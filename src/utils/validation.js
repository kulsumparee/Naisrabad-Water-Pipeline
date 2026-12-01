const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '')
}

export function normalizePakistanMobile(value) {
  const digits = digitsOnly(value)
  if (digits.length === 12 && digits.startsWith('92')) return `0${digits.slice(2)}`
  if (digits.length === 11 && digits.startsWith('03')) return digits
  if (digits.length === 10 && digits.startsWith('3')) return `0${digits}`
  return ''
}

export function isPakistanMobile(value) {
  return Boolean(normalizePakistanMobile(value))
}

export function formatPakistanMobile(value) {
  const normalized = normalizePakistanMobile(value)
  if (!normalized) return value || ''
  return `${normalized.slice(0, 4)} ${normalized.slice(4, 7)} ${normalized.slice(7)}`
}

export function normalizeCnic(value) {
  const digits = digitsOnly(value)
  return digits.length === 13 ? digits : ''
}

export function isCnic(value) {
  return Boolean(normalizeCnic(value))
}

export function formatCnic(value) {
  const digits = digitsOnly(value)
  if (digits.length !== 13) return value || ''
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`
}

export function isValidEmail(value) {
  return EMAIL_PATTERN.test(String(value || '').trim())
}

export function passwordIssues(value) {
  const password = String(value || '')
  const issues = []
  if (password.length < 12) issues.push('Use at least 12 characters.')
  if (!/[A-Za-z]/.test(password)) issues.push('Include a letter.')
  if (!/[0-9]/.test(password)) issues.push('Include a number.')
  return issues
}

export function isStrongPassword(value) {
  return passwordIssues(value).length === 0
}
