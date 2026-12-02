import { MapPin, Phone, UserRound, X } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Spinner } from '../../components/ui/Spinner'
import { BILL_STATUSES, CONNECTION_CATEGORY_LABELS, CONNECTION_STATUSES } from '../../utils/constants'
import { formatDateNumeric } from '../../utils/datetime'
import { formatPkr, remainingBalance } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { FeeStatusPill } from './FeeStatusPill'
import { buildPaymentHistory, isOpenBillStatus, latestCollection, memberInitials } from './monthlyFees'

function monthRows(month) {
  if (month.bills.length === 0) {
    return [
      {
        key: `missing-${month.year}-${month.month}`,
        amountLabel: '—',
        status: BILL_STATUSES.UNPAID,
        paidOn: null,
        paid: false,
      },
    ]
  }
  return month.bills.map((bill) => {
    const latest = latestCollection(bill)
    return {
      key: bill.id,
      amountLabel: formatPkr(Number(bill.amount_due) + Number(bill.late_fee || 0)),
      status: bill.status,
      paidOn: latest ? formatDateNumeric(latest.collectedAt) : null,
      paid: bill.status === BILL_STATUSES.PAID,
    }
  })
}

export function MemberFeeProfile({
  member,
  bills,
  connections = [],
  throughYear,
  loading,
  onRecord,
  onClose,
}) {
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
  const history = buildPaymentHistory(bills, { throughYear, connections })
  const unpaidMonths = history.reduce((count, group) => {
    const unpaidInYear = group.months.filter((month) => monthRows(month).some((row) => !row.paid)).length
    return count + unpaidInYear
  }, 0)
  const openBills = bills.filter((bill) => isOpenBillStatus(bill.status))
  const primaryConnection =
    connections.find((row) => row.status === CONNECTION_STATUSES.ACTIVE) ||
    connections[0] ||
    bills.find((bill) => bill.connections)?.connections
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
            <X className="size-4" aria-hidden="true" />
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
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
            <p className="text-xs font-medium text-slate-500">Total Paid</p>
            <p className="mt-1 text-base font-semibold text-brand-950">{formatPkr(paidTotal)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
            <p className="text-xs font-medium text-slate-500">Outstanding</p>
            <p className="mt-1 text-base font-semibold text-brand-950">{formatPkr(outstandingTotal)}</p>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Unpaid months: <span className="font-semibold text-brand-950">{unpaidMonths}</span>
        </p>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-brand-900">Payment History</h3>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500">No monthly bills have been generated for this household yet.</p>
          ) : (
            <div className="space-y-4">
              {history.map((group) => (
                <div key={group.year}>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{group.year}</p>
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
                      {group.months.flatMap((month) =>
                        monthRows(month).map((row) => (
                          <tr key={row.key}>
                            <td className="py-2 text-brand-950">{month.label}</td>
                            <td className="py-2">{row.amountLabel}</td>
                            <td className="py-2">
                              <FeeStatusPill status={row.status} />
                            </td>
                            <td className="py-2 text-slate-600">{row.paidOn || '—'}</td>
                          </tr>
                        )),
                      )}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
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
