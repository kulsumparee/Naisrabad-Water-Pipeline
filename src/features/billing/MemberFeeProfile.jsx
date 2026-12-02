import { MapPin, Phone, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Spinner } from '../../components/ui/Spinner'
import { CONNECTION_CATEGORY_LABELS } from '../../utils/constants'
import { formatDateNumeric } from '../../utils/datetime'
import { formatPkr, remainingBalance, shortPeriodLabel } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { FeeStatusPill } from './FeeStatusPill'
import { isOpenBillStatus, latestCollection, memberInitials } from './monthlyFees'

const HISTORY_PREVIEW = 5

export function MemberFeeProfile({ member, bills, loading, onRecord, onClose }) {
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

  const paidTotal = bills.reduce((sum, bill) => sum + Number(bill.amount_paid || 0), 0)
  const outstandingTotal = bills.reduce((sum, bill) => sum + remainingBalance(bill), 0)
  const unpaidMonths = bills.filter((bill) => isOpenBillStatus(bill.status)).length
  const sortedBills = [...bills].sort((left, right) => {
    if (left.period_year !== right.period_year) return right.period_year - left.period_year
    return right.period_month - left.period_month
  })
  const visibleBills = showAll ? sortedBills : sortedBills.slice(0, HISTORY_PREVIEW)
  const openBills = bills.filter((bill) => isOpenBillStatus(bill.status))
  const primaryConnection = bills.find((bill) => bill.connections)?.connections
  const categoryLabel = CONNECTION_CATEGORY_LABELS[primaryConnection?.category] || '—'

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-100 bg-brand-50 px-5 py-3">
        <div className="flex items-center gap-2 text-brand-800">
          <UserRound className="size-4" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Member Details</h2>
        </div>
        {onClose ? (
          <Button variant="ghost" size="sm" className="px-2" onClick={onClose} aria-label="Close member details">
            <X className="size-4" />
          </Button>
        ) : null}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-700 text-lg font-semibold text-white">
            {memberInitials(member.full_name)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold text-brand-950">{member.full_name}</h3>
              <span
                className={
                  member.is_active
                    ? 'rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700'
                    : 'rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600'
                }
              >
                {member.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-600">
              {member.member_code} · {categoryLabel}
              {primaryConnection?.connection_code ? ` · ${primaryConnection.connection_code}` : ''}
            </p>
          </div>
        </div>

        <dl className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-slate-700">
            <Phone className="size-4 text-brand-600" aria-hidden="true" />
            <dt className="sr-only">Phone</dt>
            <dd>{formatPakistanMobile(member.phone)}</dd>
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <MapPin className="size-4 text-brand-600" aria-hidden="true" />
            <dt className="sr-only">Area</dt>
            <dd>{member.areas?.name || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Address</dt>
            <dd className="mt-1 text-brand-950">{member.address}</dd>
          </div>
          <p className="text-xs text-slate-500">CNIC is never shown on this page.</p>
        </dl>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-3">
            <p className="text-xs font-medium text-emerald-800">Total Paid</p>
            <p className="mt-1 text-base font-semibold text-brand-950">{formatPkr(paidTotal)}</p>
          </div>
          <div className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-3">
            <p className="text-xs font-medium text-rose-800">Outstanding</p>
            <p className="mt-1 text-base font-semibold text-brand-950">{formatPkr(outstandingTotal)}</p>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Unpaid months: <span className="font-semibold text-brand-950">{unpaidMonths}</span>
        </p>

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-brand-900">Payment History</h3>
            {sortedBills.length > HISTORY_PREVIEW ? (
              <button
                type="button"
                className="text-xs font-medium text-brand-700 hover:text-brand-800"
                onClick={() => setShowAll((current) => !current)}
              >
                {showAll ? 'Show less' : 'View All'}
              </button>
            ) : null}
          </div>
          {visibleBills.length === 0 ? (
            <p className="text-sm text-slate-500">No monthly bills have been generated for this household yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="pb-2 font-medium">Month</th>
                  <th className="pb-2 font-medium">Amount</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Payment Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleBills.map((bill) => {
                  const latest = latestCollection(bill)
                  return (
                    <tr key={bill.id}>
                      <td className="py-2 text-brand-950">{shortPeriodLabel(bill.period_year, bill.period_month)}</td>
                      <td className="py-2">{formatPkr(Number(bill.amount_due) + Number(bill.late_fee || 0))}</td>
                      <td className="py-2">
                        <FeeStatusPill status={bill.status} />
                      </td>
                      <td className="py-2 text-slate-600">
                        {latest ? formatDateNumeric(latest.collectedAt) : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {openBills.length > 0 && onRecord ? (
        <div className="border-t border-slate-100 p-4">
          <Button className="w-full" onClick={() => onRecord(openBills)}>
            Record payment
          </Button>
        </div>
      ) : null}
    </div>
  )
}
