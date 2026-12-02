import { AlertCircle, CircleDollarSign, UserRound, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatCard } from '../../components/common/StatCard'
import { formatPkr, periodLabel } from '../../utils/money'

export function MonthlyFeeCards({ stats, year, month, loading, showLink = false }) {
  const period = periodLabel(Number(year), Number(month))
  const value = (amount) => (loading ? '—' : amount)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-brand-900">Monthly fee management</h2>
          <p className="mt-1 text-sm text-slate-600">
            Paid and unpaid status for {period}. Each billing month stays separate.
          </p>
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
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total active members"
          value={value(String(stats.activeMembers))}
          hint="Households with an active water connection"
          icon={Users}
        />
        <StatCard
          label="Paid this month"
          value={value(String(stats.paidMembers))}
          hint={`Members whose ${period} bills are paid`}
          icon={UserRound}
        />
        <StatCard
          label="Unpaid this month"
          value={value(String(stats.unpaidMembers))}
          hint={`Members with unpaid or partial ${period} bills`}
          icon={AlertCircle}
        />
        <StatCard
          label="Fees collected"
          value={value(formatPkr(stats.collected))}
          hint={`Amount allocated to ${period} bills`}
          icon={Wallet}
        />
        <StatCard
          label="Outstanding fees"
          value={value(formatPkr(stats.outstanding))}
          hint={`Remaining ${period} balances`}
          icon={CircleDollarSign}
        />
        <StatCard
          label="Multiple unpaid months"
          value={value(String(stats.multipleUnpaid))}
          hint="Billed this month and still owing two or more months"
          icon={AlertCircle}
        />
      </div>
    </div>
  )
}
