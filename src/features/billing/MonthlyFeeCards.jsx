import {
  AlertTriangle,
  CheckCircle2,
  CircleDollarSign,
  Users,
  UserX,
  Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatCard } from '../../components/common/StatCard'
import { formatPkr, periodLabel } from '../../utils/money'

export function MonthlyFeeCards({
  stats,
  year,
  month,
  loading,
  showLink = false,
  showHeading = true,
  action = null,
}) {
  const period = periodLabel(Number(year), Number(month))
  const billed = stats.billedMembers || 0
  const paidPercent = billed ? Math.round((stats.paidMembers / billed) * 1000) / 10 : null
  const unpaidPercent = billed ? Math.round((stats.unpaidMembers / billed) * 1000) / 10 : null
  const value = (amount) => (loading ? '—' : amount)

  return (
    <div>
      {showHeading ? (
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-brand-900">Monthly Water Fee Management</h2>
            <p className="mt-1 text-sm text-slate-600">Track payment status for all members in {period}.</p>
          </div>
          {action || showLink ? (
            <div className="flex flex-col items-stretch gap-3 sm:items-end">
              {action}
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
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          label="Total Active Members"
          value={value(String(stats.activeMembers))}
          hint="Active water connections"
          icon={Users}
        />
        <StatCard
          label={`Paid Members (${period})`}
          value={value(String(stats.paidMembers))}
          hint={paidPercent == null ? 'No bills this month' : `${paidPercent}% of billed households`}
          icon={CheckCircle2}
        />
        <StatCard
          label={`Unpaid Members (${period})`}
          value={value(String(stats.unpaidMembers))}
          hint={unpaidPercent == null ? 'No bills this month' : `${unpaidPercent}% of billed households`}
          icon={UserX}
        />
        <StatCard
          label="Total Fees Collected"
          value={value(formatPkr(stats.collected))}
          hint={`Allocated to ${period}`}
          icon={Wallet}
        />
        <StatCard
          label="Outstanding Fees"
          value={value(formatPkr(stats.outstanding))}
          hint={`Remaining ${period} balances`}
          icon={AlertTriangle}
        />
        <StatCard
          label="Multiple Unpaid Months"
          value={value(String(stats.multipleUnpaid))}
          hint="Two or more months still owing"
          icon={CircleDollarSign}
        />
      </div>
    </div>
  )
}
