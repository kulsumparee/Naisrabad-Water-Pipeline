import { useEffect, useMemo, useState } from 'react'
import { MapPin, Phone, X } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { BILL_STATUSES, CONNECTION_CATEGORY_LABELS, CONNECTION_STATUSES, PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '../../utils/constants'
import { todayIsoDate } from '../../utils/datetime'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { cn } from '../../utils/cn'
import { collectMemberMonths, isOpenBillStatus, memberInitials } from './monthlyFees'

export function MemberFeeProfile({
  member,
  bills = [],
  connections = [],
  loading,
  onCollected,
  onClose,
}) {
  const [selected, setSelected] = useState(() => new Set())
  const [method, setMethod] = useState(PAYMENT_METHODS.CASH)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const outstanding = useMemo(
    () =>
      (Array.isArray(bills) ? bills : [])
        .filter((bill) => isOpenBillStatus(bill.status))
        .sort((left, right) => left.period_year - right.period_year || left.period_month - right.period_month),
    [bills],
  )

  useEffect(() => {
    setSelected(new Set())
    setError('')
    setMethod(PAYMENT_METHODS.CASH)
    setSaving(false)
  }, [member?.id])

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center p-6">
        <Spinner label="Loading member" />
      </div>
    )
  }

  if (!member) {
    return <p className="p-5 text-sm text-slate-600">Member record was not found.</p>
  }

  const primaryConnection =
    connections.find((row) => row.status === CONNECTION_STATUSES.ACTIVE) ||
    connections[0] ||
    bills.find((bill) => bill.connections)?.connections
  const categoryLabel = CONNECTION_CATEGORY_LABELS[primaryConnection?.category] || '—'
  const selectedBills = outstanding.filter((bill) => selected.has(bill.id))
  const total = selectedBills.reduce((sum, bill) => sum + remainingBalance(bill), 0)

  function toggleBill(bill) {
    if (bill.status === BILL_STATUSES.PAID) return
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(bill.id)) next.delete(bill.id)
      else next.add(bill.id)
      return next
    })
  }

  async function handleCollect() {
    setError('')
    if (selectedBills.length === 0) {
      setError('Select the months they are paying.')
      return
    }
    setSaving(true)
    const result = await collectMemberMonths({
      memberId: member.id,
      periods: selectedBills.map((bill) => ({ year: bill.period_year, month: bill.period_month })),
      method,
      collectedOn: todayIsoDate(),
    })
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return
    }
    setSelected(new Set())
    onCollected?.(result)
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white">
            {memberInitials(member.full_name)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-brand-950">{member.full_name}</h2>
              <Badge tone={outstanding.length ? 'danger' : 'success'}>
                {outstanding.length ? 'Unpaid' : 'Paid'}
              </Badge>
            </div>
            <p className="truncate text-xs text-slate-500">
              {member.member_code} · {categoryLabel}
            </p>
          </div>
        </div>
        {onClose ? (
          <Button variant="ghost" size="md" className="px-2 text-brand-800" onClick={onClose} aria-label="Close">
            <X className="size-5" />
          </Button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div className="space-y-1 text-sm text-slate-600">
          <p className="flex items-center gap-2">
            <Phone className="size-4 text-brand-600" aria-hidden="true" />
            {formatPakistanMobile(member.phone)}
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="size-4 text-brand-600" aria-hidden="true" />
            {member.areas?.name || '—'}
          </p>
        </div>

        {outstanding.length === 0 ? (
          <p className="mt-6 rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
            This household has no outstanding months.
          </p>
        ) : (
          <div className="mt-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-brand-900">Outstanding months</h3>
                <p className="mt-1 text-xs text-slate-500">Tap the months they are paying now.</p>
              </div>
              <button
                type="button"
                className="text-xs font-semibold text-brand-800 hover:underline"
                onClick={() => {
                  if (selected.size === outstanding.length) setSelected(new Set())
                  else setSelected(new Set(outstanding.map((bill) => bill.id)))
                }}
              >
                {selected.size === outstanding.length ? 'Clear' : 'Select all'}
              </button>
            </div>
            <table className="mt-3 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="w-10 pb-2 font-medium" />
                  <th className="pb-2 pr-3 font-medium">Month</th>
                  <th className="pb-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {outstanding.map((bill) => {
                  const checked = selected.has(bill.id)
                  return (
                    <tr
                      key={bill.id}
                      className={cn(
                        'cursor-pointer border-b border-slate-100 last:border-0',
                        'min-h-12',
                        checked ? 'bg-brand-50' : 'hover:bg-slate-50',
                      )}
                      onClick={() => toggleBill(bill)}
                    >
                      <td className="py-3 pr-2">
                        <input
                          type="checkbox"
                          className="size-4"
                          checked={checked}
                          onChange={() => toggleBill(bill)}
                          onClick={(event) => event.stopPropagation()}
                        />
                      </td>
                      <td className="whitespace-nowrap py-3 pr-3 font-medium text-brand-950">
                        {periodLabel(bill.period_year, bill.period_month)}
                      </td>
                      <td className="whitespace-nowrap py-3 text-right text-slate-700">
                        {formatPkr(remainingBalance(bill))}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
      </div>

      {outstanding.length > 0 ? (
        <div className="shrink-0 border-t border-slate-100 bg-white px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Receipt total</p>
          <p className="mt-1 whitespace-nowrap text-2xl font-semibold tabular-nums text-brand-950">
            {formatPkr(total)}
          </p>
          <p className="text-xs text-slate-500">
            {selectedBills.length === 0
              ? 'No months selected'
              : `${selectedBills.length} month${selectedBills.length === 1 ? '' : 's'}`}
          </p>
          <Select
            id="collectMethod"
            className="mt-3"
            value={method}
            onChange={(event) => setMethod(event.target.value)}
            aria-label="How they paid"
          >
            {Object.values(PAYMENT_METHODS).map((value) => (
              <option key={value} value={value}>
                {PAYMENT_METHOD_LABELS[value]}
              </option>
            ))}
          </Select>
          <Button className="mt-3 w-full" onClick={handleCollect} disabled={saving || selectedBills.length === 0}>
            {saving ? 'Saving…' : 'Issue receipt'}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
