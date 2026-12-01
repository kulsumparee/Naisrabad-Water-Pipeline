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

export function periodLabel(year, month) {
  return new Date(year, month - 1, 1).toLocaleString('en-GB', {
    month: 'long',
    year: 'numeric',
  })
}
