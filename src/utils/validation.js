const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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
