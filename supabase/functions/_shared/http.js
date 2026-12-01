const DEFAULT_HEADERS = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  Vary: 'Origin',
}

const PRODUCTION_ORIGIN = 'https://naisrabad-water-pipeline.vercel.app'
const PREVIEW_ORIGIN =
  /^https:\/\/naisrabad-water-pipeline(?:-[a-z0-9]+)+-kulsumparees-projects\.vercel\.app$/
const LOCAL_ORIGIN = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/

export function isAllowedOrigin(origin) {
  if (!origin) return false
  const configured = Deno.env.get('ALLOWED_ORIGINS') || ''
  const allowList = configured
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  if (allowList.includes(origin)) return true
  if (LOCAL_ORIGIN.test(origin)) return true
  if (origin === PRODUCTION_ORIGIN) return true
  if (PREVIEW_ORIGIN.test(origin)) return true
  return false
}

function allowedOrigin(request) {
  const requestOrigin = request.headers.get('Origin') || ''
  if (isAllowedOrigin(requestOrigin)) return requestOrigin
  if (!requestOrigin) return PRODUCTION_ORIGIN
  return ''
}

export function allowedResetRedirect(value) {
  if (typeof value !== 'string' || !value) return `${PRODUCTION_ORIGIN}/reset-password`
  try {
    const url = new URL(value)
    if (url.pathname !== '/reset-password') return null
    if (!isAllowedOrigin(url.origin)) return null
    return `${url.origin}/reset-password`
  } catch {
    return null
  }
}

export function corsHeaders(request) {
  const origin = allowedOrigin(request)
  const headers = { ...DEFAULT_HEADERS }
  if (origin) headers['Access-Control-Allow-Origin'] = origin
  return headers
}

export function json(request, status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders(request),
  })
}

export function unexpected(request) {
  return json(request, 500, { error: 'Unexpected error' })
}

export function preflight(request) {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(request) })
  }
  return null
}
