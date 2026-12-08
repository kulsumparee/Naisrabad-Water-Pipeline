import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10'
import { serviceClient } from '../_shared/auth.js'
import { json, preflight, unexpected } from '../_shared/http.js'

const WINDOW_MINUTES = 15
const MAX_CODE_FAILURES = 5
const MAX_IP_FAILURES = 25
const GENERIC_FAILURE = 'Invalid Member Code or password.'

function normalizeMemberCode(value) {
  const raw = String(value || '').toUpperCase().replace(/\s+/g, '')
  if (/^\d{1,6}$/.test(raw)) return `NWP-M-${raw.padStart(4, '0')}`
  const match = raw.match(/^(?:NWP-?)?M-?(\d{1,6})$/)
  if (match) return `NWP-M-${match[1].padStart(4, '0')}`
  return raw
}

function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for') || ''
  return forwarded.split(',')[0].trim().slice(0, 64) || null
}

async function recentFailures(admin, column, value, since) {
  if (!value) return 0
  const { count } = await admin
    .from('member_login_attempts')
    .select('id', { count: 'exact', head: true })
    .eq(column, value)
    .eq('succeeded', false)
    .gte('attempted_at', since)
  return count || 0
}

async function recordAttempt(admin, memberCode, ip, succeeded) {
  await admin.from('member_login_attempts').insert({
    member_code: memberCode.slice(0, 40),
    client_ip: ip,
    succeeded,
  })
}

Deno.serve(async (request) => {
  const pre = preflight(request)
  if (pre) return pre
  if (request.method !== 'POST') return json(request, 405, { error: 'Method not allowed' })

  try {
    const body = await request.json().catch(() => ({}))
    const memberCode = normalizeMemberCode(body.memberCode)
    const password = typeof body.password === 'string' ? body.password : ''
    if (!/^NWP-M-\d{4,6}$/.test(memberCode) || password.length < 6 || password.length > 128) {
      return json(request, 400, { error: GENERIC_FAILURE })
    }

    const admin = serviceClient()
    const ip = clientIp(request)
    const since = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000).toISOString()
    const [codeFailures, ipFailures] = await Promise.all([
      recentFailures(admin, 'member_code', memberCode, since),
      recentFailures(admin, 'client_ip', ip, since),
    ])
    if (codeFailures >= MAX_CODE_FAILURES || ipFailures >= MAX_IP_FAILURES) {
      return json(request, 429, {
        error: `Too many failed attempts. Wait ${WINDOW_MINUTES} minutes and try again.`,
      })
    }

    const { data: member } = await admin
      .from('members')
      .select('id, user_id, is_active')
      .eq('member_code', memberCode)
      .maybeSingle()

    let profile = null
    if (member?.user_id && member.is_active) {
      const { data } = await admin
        .from('profiles')
        .select('id, email, role, is_active, must_change_password')
        .eq('id', member.user_id)
        .maybeSingle()
      profile = data
    }

    if (!profile || profile.role !== 'member' || !profile.is_active) {
      await recordAttempt(admin, memberCode, ip, false)
      return json(request, 401, { error: GENERIC_FAILURE })
    }

    const anon = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_ANON_KEY'), {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: signIn, error: signInError } = await anon.auth.signInWithPassword({
      email: profile.email,
      password,
    })
    if (signInError || !signIn?.session) {
      await recordAttempt(admin, memberCode, ip, false)
      return json(request, 401, { error: GENERIC_FAILURE })
    }

    await recordAttempt(admin, memberCode, ip, true)

    const { session } = signIn
    return json(request, 200, {
      session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_in: session.expires_in,
        expires_at: session.expires_at,
        token_type: session.token_type,
      },
      mustChangePassword: Boolean(profile.must_change_password),
    })
  } catch {
    return unexpected(request)
  }
})
