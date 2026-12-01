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

export function toDatetimeLocal(value) {
  if (!value) return ''
  const date = new Date(value)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function fromDatetimeLocal(value) {
  if (!value) return null
  return new Date(value).toISOString()
}
