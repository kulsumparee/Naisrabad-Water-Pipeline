import {
  cleanName,
  generateTemporaryPassword,
  isEmail,
  isOpsRole,
  normalizeCnic,
  normalizePakistanMobile,
  requireCaller,
  writeAudit,
} from '../_shared/auth.js'
import { json, preflight, unexpected } from '../_shared/http.js'

Deno.serve(async (request) => {
  const pre = preflight(request)
  if (pre) return pre
  if (request.method !== 'POST') return json(request, 405, { error: 'Method not allowed' })

  try {
    const caller = await requireCaller(request)
    if (caller.error) return json(request, caller.error.status, { error: caller.error.message })
    if (!isOpsRole(caller.profile.role)) {
      return json(request, 403, { error: 'Only committee staff can register members' })
    }
    if (caller.profile.must_change_password) {
      return json(request, 403, { error: 'Password must be changed before registering members' })
    }

    const body = await request.json()
    const fullName = cleanName(body.fullName)
    const phone = normalizePakistanMobile(body.phone)
    const address = cleanName(body.address)
    const notes = typeof body.notes === 'string' ? body.notes.trim() : ''
    const areaId = typeof body.areaId === 'string' && body.areaId ? body.areaId : null
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const cnic = normalizeCnic(body.cnic)
    const rawCnic = String(body.cnic || '').trim()

    if (fullName.length < 2 || fullName.length > 120) {
      return json(request, 400, { error: 'Full name must be between 2 and 120 characters' })
    }
    if (!phone) {
      return json(request, 400, { error: 'Enter a Pakistani mobile number, such as 03XXXXXXXXX' })
    }
    if (address.length < 5 || address.length > 240) {
      return json(request, 400, { error: 'Enter a household address between 5 and 240 characters' })
    }
    if (notes.length > 1000) {
      return json(request, 400, { error: 'Notes must be 1000 characters or fewer' })
    }
    if (!areaId) {
      return json(request, 400, { error: 'Select the village area' })
    }
    if (!rawCnic) {
      return json(request, 400, { error: 'Enter the 13-digit CNIC' })
    }
    if (!cnic) {
      return json(request, 400, { error: 'CNIC must be 13 digits' })
    }
    if (email && !isEmail(email)) {
      return json(request, 400, { error: 'Enter a valid email address for the member portal' })
    }

    let userId = null
    let temporaryPassword = null

    if (email) {
      temporaryPassword = generateTemporaryPassword()
      const { data, error } = await caller.admin.auth.admin.createUser({
        email,
        password: temporaryPassword,
        email_confirm: true,
        user_metadata: { full_name: fullName, role: 'member' },
      })
      if (error || !data.user) {
        const message = error?.message?.includes('already')
          ? 'An account with this email already exists'
          : 'Unable to create the member portal login'
        return json(request, 400, { error: message })
      }
      userId = data.user.id

      const { error: profileError } = await caller.admin.from('profiles').insert({
        id: userId,
        email,
        full_name: fullName,
        role: 'member',
        is_active: true,
        must_change_password: true,
        created_by: caller.profile.id,
      })
      if (profileError) {
        await caller.admin.auth.admin.deleteUser(userId)
        return json(request, 400, { error: 'Unable to create the member profile' })
      }
    }

    const { data: member, error: memberError } = await caller.admin
      .from('members')
      .insert({
        user_id: userId,
        full_name: fullName,
        phone,
        address,
        notes: notes || null,
        area_id: areaId,
        is_active: true,
        created_by: caller.profile.id,
      })
      .select('id, member_code, full_name, phone, address, area_id, is_active, user_id')
      .single()

    if (memberError || !member) {
      if (userId) {
        await caller.admin.from('profiles').delete().eq('id', userId)
        await caller.admin.auth.admin.deleteUser(userId)
      }
      const message = memberError?.message?.includes('areas_name')
        ? 'The selected village area is invalid'
        : 'Unable to create the member record'
      return json(request, 400, { error: memberError?.message || message })
    }

    const { error: identityError } = await caller.admin.from('member_identity').insert({
      member_id: member.id,
      cnic_normalized: cnic,
    })
    if (identityError) {
      await caller.admin.from('members').delete().eq('id', member.id)
      if (userId) {
        await caller.admin.from('profiles').delete().eq('id', userId)
        await caller.admin.auth.admin.deleteUser(userId)
      }
      const duplicate = identityError.message?.toLowerCase().includes('duplicate')
      return json(request, 400, {
        error: duplicate ? 'A member with this CNIC already exists' : 'Unable to save CNIC',
      })
    }

    await writeAudit(caller.admin, caller.profile.id, 'member_registered', 'member', member.id, {
      member_code: member.member_code,
      has_cnic: Boolean(cnic),
      has_portal: Boolean(userId),
    })

    return json(request, 200, {
      memberId: member.id,
      memberCode: member.member_code,
      email: email || null,
      temporaryPassword,
    })
  } catch {
    return unexpected(request)
  }
})
