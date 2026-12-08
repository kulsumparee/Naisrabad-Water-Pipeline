import { generateTemporaryPassword, requireCaller, writeAudit } from '../_shared/auth.js'
import { json, preflight, unexpected } from '../_shared/http.js'

Deno.serve(async (request) => {
  const pre = preflight(request)
  if (pre) return pre
  if (request.method !== 'POST') return json(request, 405, { error: 'Method not allowed' })

  try {
    const caller = await requireCaller(request)
    if (caller.error) return json(request, caller.error.status, { error: caller.error.message })
    if (caller.profile.must_change_password) {
      return json(request, 403, { error: 'Password must be changed first' })
    }

    const body = await request.json()
    const userId = typeof body.userId === 'string' ? body.userId : ''
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    if (!uuidPattern.test(userId)) return json(request, 400, { error: 'A valid user id is required' })
    if (userId === caller.profile.id) {
      return json(request, 400, { error: 'Use the password change screen for your own account' })
    }

    const { data: target, error: loadError } = await caller.admin
      .from('profiles')
      .select('id, is_active, role')
      .eq('id', userId)
      .maybeSingle()
    if (loadError || !target) return json(request, 404, { error: 'Account not found' })
    if (!target.is_active) return json(request, 400, { error: 'Activate the account before issuing a password' })

    const isSuperAdmin = caller.profile.role === 'super_admin'
    const isCommitteeResettingMember =
      caller.profile.role === 'committee' && target.role === 'member'
    if (!isSuperAdmin && !isCommitteeResettingMember) {
      return json(request, 403, { error: 'You are not allowed to reset this password' })
    }

    const temporaryPassword = generateTemporaryPassword()
    const { error: updateAuthError } = await caller.admin.auth.admin.updateUserById(userId, {
      password: temporaryPassword,
    })
    if (updateAuthError) return json(request, 400, { error: 'Unable to update the password' })

    const { error: flagError } = await caller.admin
      .from('profiles')
      .update({ must_change_password: true })
      .eq('id', userId)
    if (flagError) return json(request, 400, { error: flagError.message })

    await writeAudit(caller.admin, caller.profile.id, 'temporary_password_issued', 'profile', userId, {})

    return json(request, 200, { userId, temporaryPassword })
  } catch {
    return unexpected(request)
  }
})
