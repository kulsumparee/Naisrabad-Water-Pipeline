import { requireCaller, writeAudit } from '../_shared/auth.js'
import { json, preflight } from '../_shared/http.js'

Deno.serve(async (request) => {
  const pre = preflight(request)
  if (pre) return pre
  if (request.method !== 'POST') return json(request, 405, { error: 'Method not allowed' })

  try {
    const caller = await requireCaller(request)
    if (caller.error) return json(request, caller.error.status, { error: caller.error.message })
    if (caller.profile.role !== 'super_admin') {
      return json(request, 403, { error: 'Only Super Admin can change account status' })
    }
    if (caller.profile.must_change_password) {
      return json(request, 403, { error: 'Password must be changed first' })
    }

    const body = await request.json()
    const userId = typeof body.userId === 'string' ? body.userId : ''
    const isActive = body.isActive === true
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    if (!uuidPattern.test(userId)) return json(request, 400, { error: 'A valid user id is required' })
    if (userId === caller.profile.id) {
      return json(request, 400, { error: 'You cannot change your own account status' })
    }

    const { data: target, error: loadError } = await caller.admin
      .from('profiles')
      .select('id, role, is_active')
      .eq('id', userId)
      .maybeSingle()

    if (loadError || !target) return json(request, 404, { error: 'Account not found' })

    if (target.role === 'super_admin' && target.is_active && !isActive) {
      const { count, error: countError } = await caller.admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'super_admin')
        .eq('is_active', true)
      if (countError) return json(request, 500, { error: 'Unable to verify Super Admin accounts' })
      if ((count || 0) <= 1) {
        return json(request, 400, { error: 'Cannot deactivate the last active Super Admin' })
      }
    }

    const { error: updateError } = await caller.admin
      .from('profiles')
      .update({
        is_active: isActive,
        deactivated_at: isActive ? null : new Date().toISOString(),
        deactivated_by: isActive ? null : caller.profile.id,
      })
      .eq('id', userId)

    if (updateError) return json(request, 400, { error: updateError.message })

    if (!isActive) {
      await caller.admin.auth.admin.updateUserById(userId, { ban_duration: '876000h' })
    } else {
      await caller.admin.auth.admin.updateUserById(userId, { ban_duration: 'none' })
    }

    await writeAudit(caller.admin, caller.profile.id, isActive ? 'account_activated' : 'account_deactivated', 'profile', userId, {
      role: target.role,
    })

    return json(request, 200, { userId, isActive })
  } catch (error) {
    return json(request, 500, { error: error.message || 'Unexpected error' })
  }
})
