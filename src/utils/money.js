export function toAmount(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : 0
}

export function formatPkr(value) {
  const amount = toAmount(value)
  return `PKR ${amount.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function remainingBalance(bill) {
  return Math.max(0, toAmount(bill.amount_due) + toAmount(bill.late_fee) - toAmount(bill.amount_paid))
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function periodLabel(year, month) {
  return new Date(year, month - 1, 1).toLocaleString('en-GB', {
    month: 'long',
    year: 'numeric',
  })
}

export function shortPeriodLabel(year, month) {
  return `${SHORT_MONTHS[month - 1] || month} ${year}`
}
