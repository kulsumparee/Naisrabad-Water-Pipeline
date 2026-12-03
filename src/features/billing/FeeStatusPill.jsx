import { CheckCircle2, CircleAlert, CircleMinus, XCircle } from 'lucide-react'
import { cn } from '../../utils/cn'
import { BILL_STATUSES, FEE_STATUS_LABELS } from '../../utils/constants'

export function FeeStatusPill({ status }) {
  const paid = status === BILL_STATUSES.PAID
  const partial = status === BILL_STATUSES.PARTIAL
  const missing = status === 'none'
  const Icon = paid ? CheckCircle2 : partial ? CircleAlert : missing ? CircleMinus : XCircle

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        paid && 'bg-emerald-50 text-emerald-700',
        partial && 'bg-amber-50 text-amber-800',
        missing && 'bg-slate-100 text-slate-600',
        !paid && !partial && !missing && 'bg-rose-50 text-rose-700',
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {missing ? 'No bill' : status === BILL_STATUSES.OVERDUE ? 'Unpaid' : FEE_STATUS_LABELS[status] || 'Unpaid'}
    </span>
  )
}
