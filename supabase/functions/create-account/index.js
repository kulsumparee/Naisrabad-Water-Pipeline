import { canCreateRole, cleanName, generateTemporaryPassword, isEmail, requireCaller, writeAudit } from '../_shared/auth.js'
import { json, preflight } from '../_shared/http.js'

Deno.serve(async (request) => {
  const pre = preflight(request)
  if (pre) return pre
  if (request.method !== 'POST') return json(request, 405, { error: 'Method not allowed' })

  try {
    const caller = await requireCaller(request)
    if (caller.error) return json(request, caller.error.status, { error: caller.error.message })

    if (caller.profile.must_change_password) {
      return json(request, 403, { error: 'Password must be changed before creating accounts' })
    }

    const body = await request.json()
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const fullName = cleanName(body.fullName)
    const role = body.role

    if (!isEmail(email)) return json(request, 400, { error: 'A valid email address is required' })
    if (fullName.length < 2 || fullName.length > 120) {
      return json(request, 400, { error: 'Full name must be between 2 and 120 characters' })
    }
    if (!canCreateRole(caller.profile.role, role)) {
      return json(request, 403, { error: 'You are not allowed to create this role' })
    }
    if (role === 'super_admin' && caller.profile.role !== 'super_admin') {
      return json(request, 403, { error: 'Only Super Admin can create Super Admin accounts' })
    }

    const temporaryPassword = generateTemporaryPassword()
    const { data, error } = await caller.admin.auth.admin.createUser({
      email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: { full_name: fullName, role },
    })

    if (error || !data.user) {
      const message = error?.message?.includes('already')
        ? 'An account with this email already exists'
        : 'Unable to create the auth user'
      return json(request, 400, { error: message })
    }

    const { error: profileError } = await caller.admin.from('profiles').insert({
      id: data.user.id,
      email,
      full_name: fullName,
      role,
      is_active: true,
      must_change_password: true,
      created_by: caller.profile.id,
    })

    if (profileError) {
      await caller.admin.auth.admin.deleteUser(data.user.id)
      return json(request, 400, { error: 'Unable to create the profile' })
    }

    await writeAudit(caller.admin, caller.profile.id, 'account_created', 'profile', data.user.id, {
      email,
      role,
    })

    return json(request, 200, {
      userId: data.user.id,
      email,
      fullName,
      role,
      temporaryPassword,
    })
  } catch (error) {
    return json(request, 500, { error: error.message || 'Unexpected error' })
  }
})
