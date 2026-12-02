import { useState } from 'react'
import { AlertTriangle, CheckCircle2, MapPin, Phone, UserRound, X } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Spinner } from '../../components/ui/Spinner'
import { BILL_STATUSES, CONNECTION_CATEGORY_LABELS, CONNECTION_STATUSES, MONTHLY_WATER_FEE } from '../../utils/constants'
import { formatDateNumeric } from '../../utils/datetime'
import { formatPkr, remainingBalance, shortPeriodLabel } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { FeeStatusPill } from './FeeStatusPill'
import { buildPaymentHistory, isOpenBillStatus, latestCollection, memberInitials } from './monthlyFees'

const HISTORY_PREVIEW = 5

function historyRows(month) {
  if (!month.bills.length) {
    return [
      {
        key: `missing-${month.year}-${month.month}`,
        monthLabel: shortPeriodLabel(month.year, month.month),
        amountLabel: formatPkr(MONTHLY_WATER_FEE),
        status: BILL_STATUSES.UNPAID,
        paidOn: '—',
        paid: false,
      },
    ]
  }
  return month.bills.map((bill) => {
    const latest = latestCollection(bill)
    return {
      key: bill.id,
      monthLabel: shortPeriodLabel(month.year, month.month),
      amountLabel: formatPkr(Number(bill.amount_due) + Number(bill.late_fee || 0)),
      status: bill.status || BILL_STATUSES.UNPAID,
      paidOn: latest ? formatDateNumeric(latest.collectedAt) : '—',
      paid: bill.status === BILL_STATUSES.PAID,
    }
  })
}

export function MemberFeeProfile({
  member,
  bills = [],
  connections = [],
  throughYear,
  loading,
  onRecord,
  onClose,
}) {
  const [showAll, setShowAll] = useState(false)

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center p-6">
        <Spinner label="Loading member details" />
      </div>
    )
  }

  if (!member) {
    return <p className="p-5 text-sm text-slate-600">Member record was not found.</p>
  }

  const billList = Array.isArray(bills) ? bills : []
  const paidTotal = billList.reduce((sum, bill) => sum + Number(bill.amount_paid || 0), 0)
  const outstandingTotal = billList.reduce((sum, bill) => sum + remainingBalance(bill), 0)
  const history = buildPaymentHistory(billList, { throughYear, connections })
  const rows = history.flatMap((group) => group.months.flatMap((month) => historyRows(month)))
  const visibleRows = showAll ? rows : rows.slice(0, HISTORY_PREVIEW)
  const openBills = billList.filter((bill) => isOpenBillStatus(bill.status))
  const primaryConnection =
    connections.find((row) => row.status === CONNECTION_STATUSES.ACTIVE) ||
    connections[0] ||
    billList.find((bill) => bill.connections)?.connections
  const categoryLabel = CONNECTION_CATEGORY_LABELS[primaryConnection?.category] || '—'

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex shrink-0 items-center justify-between rounded-t-2xl bg-brand-50 px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand-700 text-white">
            <UserRound className="size-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-semibold text-brand-900">Member Details</h2>
        </div>
        {onClose ? (
          <Button variant="ghost" size="sm" className="px-2 text-brand-800" onClick={onClose} aria-label="Close member details">
            <X className="size-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-700 text-lg font-semibold text-white">
            {memberInitials(member.full_name)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-lg font-semibold text-brand-950">{member.full_name}</h3>
              <Badge tone={member.is_active ? 'success' : 'neutral'}>
                {member.is_active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <p className="mt-0.5 text-sm text-slate-500">
              {member.member_code} · {categoryLabel}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-sm text-slate-700">
          <p className="flex items-center gap-2">
            <Phone className="size-4 text-brand-600" aria-hidden="true" />
            {formatPakistanMobile(member.phone)}
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="size-4 text-brand-600" aria-hidden="true" />
            {member.areas?.name || '—'}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">Total Paid</p>
                <p className="mt-1 text-base font-semibold text-brand-950">{formatPkr(paidTotal)}</p>
              </div>
              <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <CheckCircle2 className="size-4" aria-hidden="true" />
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">Outstanding</p>
                <p className="mt-1 text-base font-semibold text-brand-950">{formatPkr(outstandingTotal)}</p>
              </div>
              <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <AlertTriangle className="size-4" aria-hidden="true" />
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-brand-900">Payment History</h3>
            {rows.length > HISTORY_PREVIEW ? (
              <button
                type="button"
                className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                onClick={() => setShowAll((current) => !current)}
              >
                {showAll ? 'Show less' : 'View All'}
              </button>
            ) : null}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[20rem] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="pb-2 pr-3 font-medium">Month</th>
                  <th className="pb-2 pr-3 font-medium">Amount</th>
                  <th className="pb-2 pr-3 font-medium">Status</th>
                  <th className="pb-2 font-medium">Payment Date</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.key} className="border-b border-slate-100 last:border-0">
                    <td className="py-2.5 pr-3 font-medium text-brand-950">{row.monthLabel}</td>
                    <td className="py-2.5 pr-3 text-slate-700">{row.amountLabel}</td>
                    <td className="py-2.5 pr-3">
                      <FeeStatusPill status={row.status} />
                    </td>
                    <td className="py-2.5 text-slate-600">{row.paidOn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {openBills.length > 0 && onRecord ? (
        <div className="shrink-0 border-t border-slate-100 p-4">
          <Button className="w-full" onClick={() => onRecord(openBills)}>
            Record payment
          </Button>
        </div>
      ) : null}
    </div>
  )
}
