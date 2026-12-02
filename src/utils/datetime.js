function pad(value) {
  return String(value).padStart(2, '0')
}

export function formatTime(value) {
  if (!value) return '—'
  return String(value).slice(0, 5)
}

export function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-GB')
}

export function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB')
}

export function formatDateNumeric(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`
}

export function todayIsoDate() {
  const now = new Date()
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function toDatetimeLocal(value) {
  if (!value) return ''
  const date = new Date(value)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function fromDatetimeLocal(value) {
  if (!value) return null
  return new Date(value).toISOString()
}

const JS_WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]

function timeToMinutes(value) {
  const [hours, minutes] = String(value || '00:00')
    .split(':')
    .map((part) => Number(part))
  return hours * 60 + minutes
}

export function nextDistributionSlot(slots) {
  if (!slots?.length) return null
  const now = new Date()
  const todayIndex = now.getDay()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  let best = null
  let bestDelta = Infinity

  slots.forEach((slot) => {
    const slotIndex = JS_WEEKDAYS.indexOf(slot.weekday)
    if (slotIndex < 0) return
    let delta = slotIndex - todayIndex
    if (delta < 0) delta += 7
    if (delta === 0 && timeToMinutes(slot.starts_at) <= nowMinutes) delta = 7
    if (delta < bestDelta) {
      bestDelta = delta
      best = slot
    }
  })

  return best
}
