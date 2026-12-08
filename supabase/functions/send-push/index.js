import { serviceClient } from '../_shared/auth.js'

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function reply(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function sameSecret(left, right) {
  if (!left || !right || left.length !== right.length) return false
  let diff = 0
  for (let index = 0; index < left.length; index += 1) {
    diff |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return diff === 0
}

function channelFor(kind) {
  if (String(kind).startsWith('payment') || kind === 'fee_reminder' || kind === 'bill') return 'payments'
  if (kind === 'general' || kind === 'interruption') return 'announcements'
  return 'default'
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return reply(405, { error: 'Method not allowed' })

  const expected = Deno.env.get('PUSH_WEBHOOK_SECRET') || ''
  if (!sameSecret(request.headers.get('x-push-secret') || '', expected)) {
    return reply(401, { error: 'Unauthorized' })
  }

  try {
    const { notification_id: notificationId } = await request.json()
    if (!UUID_PATTERN.test(String(notificationId || ''))) return reply(400, { error: 'Invalid notification' })

    const admin = serviceClient()
    const { data: notification } = await admin
      .from('notifications')
      .select('id, user_id, title, body, kind, link_path')
      .eq('id', notificationId)
      .maybeSingle()
    if (!notification) return reply(404, { error: 'Notification not found' })

    const { data: tokens } = await admin
      .from('device_push_tokens')
      .select('token')
      .eq('user_id', notification.user_id)
    if (!tokens?.length) return reply(200, { sent: 0 })

    const messages = tokens.map(({ token }) => ({
      to: token,
      title: notification.title,
      body: notification.body,
      sound: 'default',
      priority: 'high',
      channelId: channelFor(notification.kind),
      data: { notificationId: notification.id, kind: notification.kind },
    }))

    const headers = { Accept: 'application/json', 'Content-Type': 'application/json' }
    const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN')
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`

    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(messages),
    })
    const result = await response.json().catch(() => ({}))
    const tickets = Array.isArray(result?.data) ? result.data : []

    const stale = tickets
      .map((ticket, index) =>
        ticket?.status === 'error' && ticket?.details?.error === 'DeviceNotRegistered' ? messages[index].to : null,
      )
      .filter(Boolean)
    if (stale.length) {
      await admin.from('device_push_tokens').delete().in('token', stale)
    }

    return reply(200, { sent: tickets.filter((ticket) => ticket?.status === 'ok').length, removed: stale.length })
  } catch {
    return reply(500, { error: 'Unexpected error' })
  }
})
