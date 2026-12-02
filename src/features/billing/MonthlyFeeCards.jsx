import {
  AlertTriangle,
  CheckCircle2,
  CircleDollarSign,
  Users,
  UserX,
  Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '../../utils/cn'
import { formatPkr, periodLabel } from '../../utils/money'

const cardStyles = {
  blue: 'bg-white',
  green: 'border-emerald-100 bg-emerald-50/70',
  red: 'border-rose-100 bg-rose-50/70',
  orange: 'border-amber-100 bg-amber-50/70',
  purple: 'border-violet-100 bg-violet-50/70',
}

const iconStyles = {
  blue: 'bg-blue-50 text-blue-600',
  green: 'bg-emerald-100 text-emerald-700',
  red: 'bg-rose-100 text-rose-700',
  orange: 'bg-amber-100 text-amber-700',
  purple: 'bg-violet-100 text-violet-700',
}

function SummaryCard({ label, value, hint, icon: Icon, tone = 'blue', loading }) {
  return (
    <div className={cn('rounded-2xl border border-slate-200 p-4 shadow-sm', cardStyles[tone])}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'inline-flex size-10 shrink-0 items-center justify-center rounded-full',
            iconStyles[tone],
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-brand-950">
            {loading ? '—' : value}
          </p>
          {hint ? <p className="mt-0.5 text-xs font-medium text-slate-500">{hint}</p> : null}
        </div>
      </div>
    </div>
  )
}

export function MonthlyFeeCards({ stats, year, month, loading, showLink = false, showHeading = true }) {
  const period = periodLabel(Number(year), Number(month))
  const billed = stats.billedMembers || 0
  const paidPercent = billed ? Math.round((stats.paidMembers / billed) * 1000) / 10 : null
  const unpaidPercent = billed ? Math.round((stats.unpaidMembers / billed) * 1000) / 10 : null

  return (
    <div>
      {showHeading ? (
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-brand-900">Monthly Water Fee Management</h2>
            <p className="mt-1 text-sm text-slate-600">Track payment status for all members in {period}.</p>
          </div>
          {showLink ? (
            <Link
              to={`/admin/monthly-fees?year=${year}&month=${month}`}
              className="text-sm font-medium text-brand-700 hover:text-brand-800"
            >
              Open monthly records
            </Link>
          ) : null}
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <SummaryCard
          label="Total Active Members"
          value={String(stats.activeMembers)}
          hint="Active water connections"
          icon={Users}
          tone="blue"
          loading={loading}
        />
        <SummaryCard
          label={`Paid Members (${period})`}
          value={String(stats.paidMembers)}
          hint={paidPercent == null ? 'No bills this month' : `${paidPercent}% of billed households`}
          icon={CheckCircle2}
          tone="green"
          loading={loading}
        />
        <SummaryCard
          label={`Unpaid Members (${period})`}
          value={String(stats.unpaidMembers)}
          hint={unpaidPercent == null ? 'No bills this month' : `${unpaidPercent}% of billed households`}
          icon={UserX}
          tone="red"
          loading={loading}
        />
        <SummaryCard
          label="Total Fees Collected"
          value={formatPkr(stats.collected)}
          hint={`Allocated to ${period}`}
          icon={Wallet}
          tone="blue"
          loading={loading}
        />
        <SummaryCard
          label="Outstanding Fees"
          value={formatPkr(stats.outstanding)}
          hint={`Remaining ${period} balances`}
          icon={AlertTriangle}
          tone="orange"
          loading={loading}
        />
        <SummaryCard
          label="Multiple Unpaid Months"
          value={String(stats.multipleUnpaid)}
          hint="Two or more months still owing"
          icon={CircleDollarSign}
          tone="purple"
          loading={loading}
        />
      </div>
    </div>
  )
}
