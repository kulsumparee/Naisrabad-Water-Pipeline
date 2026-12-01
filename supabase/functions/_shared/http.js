const DEFAULT_HEADERS = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

function allowedOrigin(request) {
  const requestOrigin = request.headers.get('Origin') || ''
  const configured = Deno.env.get('ALLOWED_ORIGINS') || ''
  const allowList = configured
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)

  if (allowList.includes('*')) return '*'
  if (requestOrigin && allowList.includes(requestOrigin)) return requestOrigin

  if (
    requestOrigin.startsWith('http://127.0.0.1:') ||
    requestOrigin.startsWith('http://localhost:') ||
    requestOrigin.endsWith('.vercel.app')
  ) {
    return requestOrigin
  }

  return allowList[0] || 'http://127.0.0.1:3847'
}

export function corsHeaders(request) {
  return {
    ...DEFAULT_HEADERS,
    'Access-Control-Allow-Origin': allowedOrigin(request),
  }
}

export function json(request, status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders(request),
  })
}

export function preflight(request) {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(request) })
  }
  return null
}
