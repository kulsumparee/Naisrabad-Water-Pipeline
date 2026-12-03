import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Textarea } from '../../components/ui/Textarea'
import { BILL_STATUSES, CONNECTION_STATUSES, MONTHLY_WATER_FEE, PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '../../utils/constants'
import { todayIsoDate } from '../../utils/datetime'
import { formatPkr } from '../../utils/money'
import { cn } from '../../utils/cn'
import {
  MONTH_OPTIONS,
  YEAR_OPTIONS,
  billForPeriod,
  collectMemberMonths,
  loadMemberFeeProfile,
  monthCharge,
  monthKey,
} from './monthlyFees'

function currentYear() {
  return new Date().getFullYear()
}

export function CollectPaymentModal({
  open,
  memberId,
  preset = [],
  onClose,
  onCollected,
}) {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [member, setMember] = useState(null)
  const [bills, setBills] = useState([])
  const [connections, setConnections] = useState([])
  const [year, setYear] = useState(String(currentYear()))
  const [selected, setSelected] = useState(() => new Set())
  const [method, setMethod] = useState(PAYMENT_METHODS.CASH)
  const [notes, setNotes] = useState('')
  const [collectedOn, setCollectedOn] = useState(todayIsoDate())
  const presetKey = (preset || []).map((item) => monthKey(item.year, item.month)).join(',')

  useEffect(() => {
    if (!open || !memberId) return undefined
    let mounted = true
    setLoading(true)
    setError('')
    setNotes('')
    setMethod(PAYMENT_METHODS.CASH)
    setCollectedOn(todayIsoDate())
    loadMemberFeeProfile(memberId).then((result) => {
      if (!mounted) return
      if (result.error) setError(result.error)
      setMember(result.member)
      setBills(result.bills || [])
      setConnections(result.connections || [])
      const items = presetKey
        ? presetKey.split(',').map((key) => {
            const [selectedYear, selectedMonth] = key.split('-').map(Number)
            return { year: selectedYear, month: selectedMonth }
          })
        : []
      const presetYear = Number(items[0]?.year) || currentYear()
      setYear(String(presetYear))
      setSelected(new Set(items.map((item) => monthKey(item.year, item.month))))
      setLoading(false)
    })
    return () => {
      mounted = false
    }
  }, [open, memberId, presetKey])

  const hasActiveTap = connections.some((row) => row.status === CONNECTION_STATUSES.ACTIVE)
  const yearNumber = Number(year)
  const yearIndex = YEAR_OPTIONS.indexOf(yearNumber)

  const months = useMemo(
    () =>
      MONTH_OPTIONS.map((option) => {
        const month = Number(option.value)
        const bill = billForPeriod(bills, yearNumber, month)
        const paid = bill?.status === BILL_STATUSES.PAID
        const amount = monthCharge(bill)
        return {
          year: yearNumber,
          month,
          label: option.label,
          short: option.label.slice(0, 3),
          bill,
          paid,
          amount,
          key: monthKey(yearNumber, month),
        }
      }),
    [bills, yearNumber],
  )

  const selectedMonths = useMemo(() => {
    return [...selected]
      .map((key) => {
        const [selectedYear, selectedMonth] = key.split('-').map(Number)
        const bill = billForPeriod(bills, selectedYear, selectedMonth)
        if (bill?.status === BILL_STATUSES.PAID) return null
        return {
          year: selectedYear,
          month: selectedMonth,
          amount: monthCharge(bill),
          key,
        }
      })
      .filter(Boolean)
      .sort((left, right) => left.year - right.year || left.month - right.month)
  }, [selected, bills])
  const total = selectedMonths.reduce((sum, item) => sum + item.amount, 0)

  function toggleMonth(item) {
    if (item.paid) return
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(item.key)) next.delete(item.key)
      else next.add(item.key)
      return next
    })
  }

  function selectUnpaid() {
    setSelected(new Set(months.filter((item) => !item.paid && item.bill).map((item) => item.key)))
  }

  function selectYear() {
    setSelected(new Set(months.filter((item) => !item.paid).map((item) => item.key)))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (selectedMonths.length === 0) {
      setError('Select the months you are collecting.')
      return
    }
    setSaving(true)
    const result = await collectMemberMonths({
      memberId,
      periods: selectedMonths.map((item) => ({ year: item.year, month: item.month })),
      method,
      notes: notes.trim(),
      collectedOn,
    })
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return
    }
    onCollected?.({
      ...result,
      member,
      method,
      collectedOn,
      lines: (result.receipts || []).map((item) => ({
        year: Number(item.year),
        month: Number(item.month),
        amount: Number(item.amount || 0),
      })),
    })
  }

  return (
    <Modal
      open={open}
      title="Take payment"
      onClose={onClose}
      className="max-w-xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="collect-months-form" disabled={saving || loading || selectedMonths.length === 0}>
            {saving ? 'Saving…' : `Collect ${formatPkr(total)}`}
          </Button>
        </>
      }
    >
      <form id="collect-months-form" className="space-y-4" onSubmit={handleSubmit}>
        {loading ? <Spinner label="Loading this household" /> : null}
        {member ? (
          <p className="text-sm text-slate-600">
            <span className="font-semibold text-brand-950">{member.full_name}</span>
            {member.member_code ? ` · ${member.member_code}` : ''}
            . Tap every month they are paying now. One month, a few months, or the whole year.
          </p>
        ) : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {!loading && !hasActiveTap ? (
          <Alert tone="warning">This household has no active water tap, so a fee cannot be collected yet.</Alert>
        ) : null}

        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            className="px-2"
            disabled={yearIndex <= 0}
            onClick={() => setYear(String(YEAR_OPTIONS[Math.max(0, yearIndex - 1)]))}
            aria-label="Previous year"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <p className="text-base font-semibold text-brand-950">{year}</p>
          <Button
            variant="outline"
            size="sm"
            className="px-2"
            disabled={yearIndex < 0 || yearIndex >= YEAR_OPTIONS.length - 1}
            onClick={() => setYear(String(YEAR_OPTIONS[Math.min(YEAR_OPTIONS.length - 1, yearIndex + 1)]))}
            aria-label="Next year"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={selectUnpaid}>
            Unpaid months
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={selectYear}>
            Whole year
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {months.map((item) => {
            const checked = selected.has(item.key)
            return (
              <button
                key={item.key}
                type="button"
                disabled={item.paid || !hasActiveTap}
                onClick={() => toggleMonth(item)}
                className={cn(
                  'min-h-20 rounded-xl border px-2 py-2 text-left transition-colors',
                  item.paid && 'cursor-not-allowed border-emerald-200 bg-emerald-50 text-emerald-800',
                  !item.paid && checked && 'border-brand-700 bg-brand-700 text-white',
                  !item.paid && !checked && 'border-slate-200 bg-white hover:border-brand-400',
                )}
              >
                <span className="block text-sm font-semibold">{item.short}</span>
                <span className={cn('mt-1 block text-xs', checked && !item.paid ? 'text-brand-100' : 'text-slate-500')}>
                  {item.paid ? 'Paid' : formatPkr(item.amount || MONTHLY_WATER_FEE)}
                </span>
              </button>
            )
          })}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <p className="text-sm text-slate-600">
            {selectedMonths.length === 0
              ? 'No months selected yet.'
              : `${selectedMonths.length} month${selectedMonths.length === 1 ? '' : 's'} selected`}
          </p>
          <p className="mt-1 text-xl font-semibold text-brand-950">Total {formatPkr(total)}</p>
        </div>

        <div>
          <Label htmlFor="collectDate">Payment date</Label>
          <Input
            id="collectDate"
            type="date"
            value={collectedOn}
            max={todayIsoDate()}
            onChange={(event) => setCollectedOn(event.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="collectMethod">How they paid</Label>
          <Select id="collectMethod" value={method} onChange={(event) => setMethod(event.target.value)}>
            {Object.values(PAYMENT_METHODS).map((value) => (
              <option key={value} value={value}>
                {PAYMENT_METHOD_LABELS[value]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="collectNotes" optional>
            Notes
          </Label>
          <Textarea id="collectNotes" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </div>
      </form>
    </Modal>
  )
}
