import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const STAFF_ROLES = new Set(['super_admin', 'committee', 'cashier'])
const ALL_ROLES = new Set(['super_admin', 'committee', 'cashier', 'member'])

export function serviceClient() {
  const url = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceRoleKey) {
    throw new Error('Missing Supabase service configuration')
  }
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export function userClient(request) {
  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const authorization = request.headers.get('Authorization') || ''
  return createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function requireCaller(request) {
  const authorization = request.headers.get('Authorization') || ''
  if (!authorization.startsWith('Bearer ')) {
    return { error: { status: 401, message: 'Missing access token' } }
  }

  const users = userClient(request)
  const {
    data: { user },
    error,
  } = await users.auth.getUser()
  if (error || !user) {
    return { error: { status: 401, message: 'Invalid or expired session' } }
  }

  const admin = serviceClient()
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id, email, full_name, role, is_active, must_change_password')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    return { error: { status: 500, message: 'Unable to load profile' } }
  }
  if (!profile || !profile.is_active) {
    return { error: { status: 403, message: 'Account is inactive or not provisioned' } }
  }

  return { user, profile, admin }
}

export function isEmail(value) {
  return typeof value === 'string' && EMAIL_PATTERN.test(value.trim().toLowerCase())
}

export function cleanName(value) {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/\s+/g, ' ')
}

export function isRole(value) {
  return ALL_ROLES.has(value)
}

export function isStaffRole(value) {
  return STAFF_ROLES.has(value)
}

export function canCreateRole(callerRole, targetRole) {
  if (callerRole === 'super_admin') return isRole(targetRole)
  if (callerRole === 'committee') return targetRole === 'member'
  return false
}

export function isOpsRole(role) {
  return role === 'super_admin' || role === 'committee'
}

export function normalizePakistanMobile(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('92')) return `0${digits.slice(2)}`
  if (digits.length === 11 && digits.startsWith('03')) return digits
  if (digits.length === 10 && digits.startsWith('3')) return `0${digits}`
  return ''
}

export function normalizeCnic(value) {
  const digits = String(value || '').replace(/\D/g, '')
  return digits.length === 13 ? digits : ''
}

export function generateTemporaryPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@$%'
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
}

export async function writeAudit(admin, actorId, action, entityType, entityId, metadata) {
  const { error } = await admin.rpc('write_audit_bridge', {
    actor: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata: metadata || {},
  })
  if (error) {
    throw new Error('Unable to write audit log')
  }
}
