import { generateTemporaryPassword, isOpsRole, requireCaller, writeAudit } from '../_shared/auth.js'
import { json, preflight, unexpected } from '../_shared/http.js'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// `.invalid` is reserved (RFC 2606) and can never receive mail, so these internal
// login addresses cannot be used to hijack an account through email.
function appLoginEmail(memberCode) {
  return `${memberCode.toLowerCase()}@members.nasirabad.invalid`
}

Deno.serve(async (request) => {
  const pre = preflight(request)
  if (pre) return pre
  if (request.method !== 'POST') return json(request, 405, { error: 'Method not allowed' })

  try {
    const caller = await requireCaller(request)
    if (caller.error) return json(request, caller.error.status, { error: caller.error.message })
    if (!isOpsRole(caller.profile.role)) {
      return json(request, 403, { error: 'Only committee staff can enable member app logins' })
    }
    if (caller.profile.must_change_password) {
      return json(request, 403, { error: 'Password must be changed first' })
    }

    const body = await request.json()
    const memberId = typeof body.memberId === 'string' ? body.memberId : ''
    if (!UUID_PATTERN.test(memberId)) return json(request, 400, { error: 'A valid member id is required' })

    const { data: member, error: memberError } = await caller.admin
      .from('members')
      .select('id, user_id, member_code, full_name, is_active')
      .eq('id', memberId)
      .maybeSingle()
    if (memberError || !member) return json(request, 404, { error: 'Member not found' })
    if (!member.is_active) return json(request, 400, { error: 'Activate the member before enabling app login' })

    const temporaryPassword = generateTemporaryPassword()
    let created = false

    if (member.user_id) {
      const { data: profile } = await caller.admin
        .from('profiles')
        .select('id, role, is_active')
        .eq('id', member.user_id)
        .maybeSingle()
      if (!profile || profile.role !== 'member') {
        return json(request, 400, { error: 'This member is linked to a non-member account' })
      }
      if (!profile.is_active) {
        return json(request, 400, { error: 'This member login is deactivated. Reactivate it first.' })
      }

      const { error: updateError } = await caller.admin.auth.admin.updateUserById(member.user_id, {
        password: temporaryPassword,
      })
      if (updateError) return json(request, 400, { error: 'Unable to reset the app password' })

      const { error: flagError } = await caller.admin
        .from('profiles')
        .update({ must_change_password: true })
        .eq('id', member.user_id)
      if (flagError) return json(request, 400, { error: 'Unable to require a new password' })
    } else {
      const email = appLoginEmail(member.member_code)
      const { data, error } = await caller.admin.auth.admin.createUser({
        email,
        password: temporaryPassword,
        email_confirm: true,
        user_metadata: { full_name: member.full_name, role: 'member', member_code: member.member_code },
      })
      if (error || !data.user) {
        return json(request, 400, { error: 'Unable to create the app login' })
      }
      const userId = data.user.id

      const { error: profileError } = await caller.admin.from('profiles').insert({
        id: userId,
        email,
        full_name: member.full_name,
        role: 'member',
        is_active: true,
        must_change_password: true,
        created_by: caller.profile.id,
      })
      if (profileError) {
        await caller.admin.auth.admin.deleteUser(userId)
        return json(request, 400, { error: 'Unable to create the member profile' })
      }

      const { error: linkError } = await caller.admin
        .from('members')
        .update({ user_id: userId })
        .eq('id', member.id)
        .is('user_id', null)
      if (linkError) {
        await caller.admin.from('profiles').delete().eq('id', userId)
        await caller.admin.auth.admin.deleteUser(userId)
        return json(request, 400, { error: 'Unable to link the app login to this member' })
      }
      created = true
    }

    await writeAudit(
      caller.admin,
      caller.profile.id,
      created ? 'member_app_login_enabled' : 'member_app_password_reset',
      'member',
      member.id,
      { member_code: member.member_code },
    )

    return json(request, 200, {
      memberCode: member.member_code,
      temporaryPassword,
      created,
    })
  } catch {
    return unexpected(request)
  }
})
