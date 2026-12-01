import { isOpsRole, requireCaller, writeAudit } from '../_shared/auth.js'
import { json, preflight } from '../_shared/http.js'

Deno.serve(async (request) => {
  const pre = preflight(request)
  if (pre) return pre
  if (request.method !== 'POST') return json(request, 405, { error: 'Method not allowed' })

  try {
    const caller = await requireCaller(request)
    if (caller.error) return json(request, caller.error.status, { error: caller.error.message })
    if (!isOpsRole(caller.profile.role)) {
      return json(request, 403, { error: 'Only committee staff can change member status' })
    }
    if (caller.profile.must_change_password) {
      return json(request, 403, { error: 'Password must be changed first' })
    }

    const body = await request.json()
    const memberId = typeof body.memberId === 'string' ? body.memberId : ''
    const isActive = body.isActive === true
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    if (!uuidPattern.test(memberId)) return json(request, 400, { error: 'A valid member id is required' })

    const { data: member, error: loadError } = await caller.admin
      .from('members')
      .select('id, user_id, member_code, is_active')
      .eq('id', memberId)
      .maybeSingle()

    if (loadError || !member) return json(request, 404, { error: 'Member not found' })

    const { error: updateError } = await caller.admin
      .from('members')
      .update({
        is_active: isActive,
        deactivated_at: isActive ? null : new Date().toISOString(),
        deactivated_by: isActive ? null : caller.profile.id,
      })
      .eq('id', memberId)

    if (updateError) return json(request, 400, { error: updateError.message })

    if (member.user_id) {
      await caller.admin
        .from('profiles')
        .update({
          is_active: isActive,
          deactivated_at: isActive ? null : new Date().toISOString(),
          deactivated_by: isActive ? null : caller.profile.id,
        })
        .eq('id', member.user_id)

      if (!isActive) {
        await caller.admin.auth.admin.updateUserById(member.user_id, { ban_duration: '876000h' })
      } else {
        await caller.admin.auth.admin.updateUserById(member.user_id, { ban_duration: 'none' })
      }
    }

    await writeAudit(
      caller.admin,
      caller.profile.id,
      isActive ? 'member_activated' : 'member_deactivated',
      'member',
      memberId,
      { member_code: member.member_code },
    )

    return json(request, 200, { memberId, isActive })
  } catch (error) {
    return json(request, 500, { error: error.message || 'Unexpected error' })
  }
})
