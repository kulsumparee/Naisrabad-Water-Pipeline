import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10'
import { isEmail, serviceClient, writeAudit } from '../_shared/auth.js'
import { allowedResetRedirect, json, preflight } from '../_shared/http.js'

Deno.serve(async (request) => {
  const pre = preflight(request)
  if (pre) return pre
  if (request.method !== 'POST') return json(request, 405, { error: 'Method not allowed' })

  const generic = {
    ok: true,
    message: 'If an active account exists for that email, a reset link will be sent.',
  }

  try {
    const body = await request.json()
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    if (!isEmail(email)) return json(request, 200, generic)

    const admin = serviceClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('id, email, is_active')
      .eq('email', email)
      .maybeSingle()

    if (!profile || !profile.is_active) {
      return json(request, 200, generic)
    }

    const redirectTo = allowedResetRedirect(body.redirectTo)
    if (!redirectTo) return json(request, 200, generic)
    const mailer = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_ANON_KEY'), {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { error } = await mailer.auth.resetPasswordForEmail(email, { redirectTo })
    if (error) return json(request, 200, generic)

    await writeAudit(admin, profile.id, 'password_reset_requested', 'profile', profile.id, {})
    return json(request, 200, generic)
  } catch {
    return json(request, 200, generic)
  }
})
