import { CalendarDays, Download, Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pagination } from '../../components/common/Pagination'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { Textarea } from '../../components/ui/Textarea'
import { useAuth } from '../../context/useAuth'
import { supabase } from '../../lib/supabase'
import {
  CONNECTION_CATEGORY_LABELS,
  PAGE_SIZE,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  ROLES,
} from '../../utils/constants'
import { formatDateNumeric, todayIsoDate } from '../../utils/datetime'
import { formatPkr, periodLabel, remainingBalance, shortPeriodLabel } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { BillingPolicyForm } from './BillingPolicyForm'
import { FeeStatusPill } from './FeeStatusPill'
import { MemberFeeProfile } from './MemberFeeProfile'
import { MonthlyFeeCards } from './MonthlyFeeCards'
import { PeriodPicker } from './PeriodPicker'
import {
  countOpenBillsByMember,
  exportMonthlyFeeCsv,
  feeAreaName,
  generateBillsForPeriod,
  isOpenBillStatus,
  latestCollection,
  loadMemberFeeProfile,
  loadMonthlyFeeBundle,
  summarizeMonthlyFees,
} from './monthlyFees'

const emptyPayment = {
  method: PAYMENT_METHODS.CASH,
  notes: '',
  collectedOn: todayIsoDate(),
}

function currentPeriod() {
  const now = new Date()
  return { year: String(now.getFullYear()), month: String(now.getMonth() + 1) }
}

function statusFromSearch(value) {
  if (value === 'paid' || value === 'unpaid' || value === 'partial' || value === 'multiple') {
    return value
  }
  return 'all'
}

export function MonthlyFeesPage() {
  const { profile } = useAuth()
  const isOps = profile?.role === ROLES.SUPER_ADMIN || profile?.role === ROLES.COMMITTEE
  const initial = currentPeriod()
  const [searchParams, setSearchParams] = useSearchParams()
  const [year, setYear] = useState(searchParams.get('year') || initial.year)
  const [month, setMonth] = useState(searchParams.get('month') || initial.month)
  const [bills, setBills] = useState([])
  const [openBills, setOpenBills] = useState([])
  const [activeMemberIds, setActiveMemberIds] = useState(new Set())
  const [areas, setAreas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState(statusFromSearch(searchParams.get('status')))
  const tableRef = useRef(null)
  const [areaFilter, setAreaFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [profileMemberId, setProfileMemberId] = useState(searchParams.get('member'))
  const [profileData, setProfileData] = useState({ member: null, bills: [], connections: [] })
  const [profileLoading, setProfileLoading] = useState(false)
  const [policyReady, setPolicyReady] = useState(true)
  const [dueDay, setDueDay] = useState(null)
  const [showPolicy, setShowPolicy] = useState(false)
  const [payBills, setPayBills] = useState([])
  const [selectedBillIds, setSelectedBillIds] = useState([])
  const [amounts, setAmounts] = useState({})
  const [form, setForm] = useState(emptyPayment)
  const [saving, setSaving] = useState(false)
  const [issued, setIssued] = useState([])
  const [generating, setGenerating] = useState(false)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    setError('')
    const result = await loadMonthlyFeeBundle(Number(year), Number(month))
    if (result.error) setError(result.error)
    setBills(result.bills)
    setOpenBills(result.openBills)
    setActiveMemberIds(result.activeMemberIds)
    setAreas(result.areas)
    setLoading(false)
  }, [year, month])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    let mounted = true
    supabase
      .from('billing_policies')
      .select('due_day')
      .eq('is_active', true)
      .maybeSingle()
      .then(({ data }) => {
        if (!mounted) return
        setPolicyReady(Boolean(data?.due_day))
        setDueDay(data?.due_day ?? null)
        setShowPolicy(!data?.due_day)
      })
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    const next = { year, month }
    if (statusFilter !== 'all') next.status = statusFilter
    if (profileMemberId) next.member = profileMemberId
    setSearchParams(next, { replace: true })
  }, [year, month, statusFilter, profileMemberId, setSearchParams])

  useEffect(() => {
    if (!profileMemberId) {
      setProfileData({ member: null, bills: [], connections: [] })
      setProfileLoading(false)
      return undefined
    }
    let mounted = true
    setProfileLoading(true)
    loadMemberFeeProfile(profileMemberId).then((result) => {
      if (!mounted) return
      if (result.error) setError(result.error)
      setProfileData({
        member: result.member,
        bills: result.bills,
        connections: result.connections,
      })
      setProfileLoading(false)
    })
    return () => {
      mounted = false
    }
  }, [profileMemberId])

  function applyStatusFilter(nextStatus) {
    setStatusFilter((current) => (current === nextStatus ? 'all' : nextStatus))
    setPage(1)
    tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function handleGenerate() {
    setError('')
    setMessage('')
    setGenerating(true)
    try {
      const result = await generateBillsForPeriod(year, month)
      if (result.error) throw new Error(result.error)
      await load()
      const period = periodLabel(Number(year), Number(month))
      if (result.count > 0) {
        setMessage(`Created ${result.count} ${period} bills. Click a name to take payment.`)
      } else if (result.activeConnections === 0) {
        setError('No active water taps yet. Open Water taps and approve the household’s existing tap.')
      } else {
        setMessage(`${period} bills are already ready. Click a name to take payment.`)
      }
    } catch (generateErr) {
      setError(generateErr.message)
    } finally {
      setGenerating(false)
    }
  }

  const openCounts = useMemo(() => countOpenBillsByMember(openBills), [openBills])
  const stats = useMemo(
    () => summarizeMonthlyFees(bills, openBills, activeMemberIds),
    [bills, openBills, activeMemberIds],
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return bills.filter((row) => {
      if (areaFilter !== 'all') {
        const areaId = row.connections?.area_id || row.members?.area_id
        if (areaId !== areaFilter) return false
      }
      if (statusFilter === 'paid' && row.status !== 'paid') return false
      if (statusFilter === 'unpaid' && row.status !== 'unpaid' && row.status !== 'overdue') return false
      if (statusFilter === 'partial' && row.status !== 'partial') return false
      if (statusFilter === 'multiple' && (openCounts.get(row.member_id) || 0) < 2) return false
      if (!needle) return true
      const haystack = [
        row.members?.full_name,
        row.members?.member_code,
        row.members?.phone,
        row.connections?.connection_code,
        feeAreaName(row),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [bills, query, statusFilter, areaFilter, openCounts])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const rangeStart = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filtered.length)
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map((row, index) => ({
    ...row,
    rowNumber: rangeStart + index,
  }))

  function openProfile(memberId) {
    setProfileMemberId(memberId)
  }

  function closeProfile() {
    setProfileMemberId(null)
  }

  function openPay(rows) {
    const list = rows.filter((row) => isOpenBillStatus(row.status))
    setPayBills(list)
    setSelectedBillIds(list.length === 1 ? [list[0].id] : [])
    const nextAmounts = {}
    list.forEach((row) => {
      nextAmounts[row.id] = remainingBalance(row).toFixed(2)
    })
    setAmounts(nextAmounts)
    setForm({ ...emptyPayment, collectedOn: todayIsoDate() })
  }

  function toggleBill(billId) {
    setSelectedBillIds((current) =>
      current.includes(billId) ? current.filter((id) => id !== billId) : [...current, billId],
    )
  }

  async function handleCollect(event) {
    event.preventDefault()
    setError('')
    if (selectedBillIds.length === 0) {
      setError('Select the billing month or months this payment is for.')
      return
    }
    if (!form.collectedOn) {
      setError('Enter the payment date.')
      return
    }
    setSaving(true)
    const receipts = []
    try {
      for (const billId of selectedBillIds) {
        const amount = Number(amounts[billId])
        if (!Number.isFinite(amount) || amount <= 0) {
          throw new Error('Enter an amount greater than zero for each selected month.')
        }
        const { data, error: payError } = await supabase.rpc('record_bill_payment', {
          target_bill: billId,
          amount,
          method: form.method,
          notes: form.notes.trim() || null,
          collected_on: `${form.collectedOn}T12:00:00.000Z`,
        })
        if (payError) throw payError
        receipts.push(data)
      }
      setIssued(receipts)
      setPayBills([])
      if (profileMemberId) {
        const refreshed = await loadMemberFeeProfile(profileMemberId)
        setProfileData({
          member: refreshed.member,
          bills: refreshed.bills,
          connections: refreshed.connections,
        })
      }
      await load()
    } catch (payErr) {
      setError(payErr.message)
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    { key: 'rowNumber', label: '#' },
    {
      key: 'member_code',
      label: 'Member Code',
      render: (row) => row.members?.member_code || '—',
    },
    {
      key: 'name',
      label: 'Name',
      render: (row) => row.members?.full_name || '—',
    },
    {
      key: 'phone',
      label: 'Phone',
      render: (row) => (row.members?.phone ? formatPakistanMobile(row.members.phone) : '—'),
    },
    {
      key: 'area',
      label: 'Area',
      render: (row) => feeAreaName(row),
    },
    {
      key: 'category',
      label: 'Type',
      render: (row) => CONNECTION_CATEGORY_LABELS[row.category] || '—',
    },
    {
      key: 'period',
      label: 'Billing Month',
      render: (row) => shortPeriodLabel(row.period_year, row.period_month),
    },
    {
      key: 'fee',
      label: 'Amount',
      render: (row) => formatPkr(Number(row.amount_due) + Number(row.late_fee || 0)),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <span className="inline-flex flex-col gap-1">
          <FeeStatusPill status={row.status} />
          {(openCounts.get(row.member_id) || 0) >= 2 ? (
            <span className="text-xs text-rose-700">{openCounts.get(row.member_id)} unpaid months</span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'date',
      label: 'Payment Date',
      render: (row) => {
        const latest = latestCollection(row)
        return latest ? formatDateNumeric(latest.collectedAt) : '—'
      },
    },
    {
      key: 'receipt',
      label: 'Receipt #',
      render: (row) => latestCollection(row)?.receiptNumber || '—',
    },
  ]

  const panelOpen = Boolean(profileMemberId)

  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
            <CalendarDays className="size-6 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-brand-950">Fees</h1>
            <p className="mt-1 text-sm text-slate-600">
              Pick the month, then click a name to take PKR 100. Click Paid or Unpaid to see that list.
            </p>
          </div>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
          <PeriodPicker
            idPrefix="fee"
            year={year}
            month={month}
            onChange={(next) => {
              setYear(next.year)
              setMonth(next.month)
              setPage(1)
              setMessage('')
            }}
          />
          {isOps ? (
            <Button onClick={handleGenerate} disabled={generating || !policyReady}>
              {generating ? 'Creating…' : `Create ${periodLabel(Number(year), Number(month))} bills`}
            </Button>
          ) : null}
        </div>
      </div>

      {isOps ? (
        <div className="mb-4">
          {policyReady && !showPolicy ? (
            <p className="text-sm text-slate-600">
              Monthly fee is PKR 100, due on day {dueDay} of each month.{' '}
              <button
                type="button"
                className="font-semibold text-brand-800 hover:underline"
                onClick={() => setShowPolicy(true)}
              >
                Change due day
              </button>
            </p>
          ) : (
            <BillingPolicyForm
              onSaved={(policy) => {
                setPolicyReady(true)
                setDueDay(policy?.due_day ?? dueDay)
                setShowPolicy(false)
              }}
            />
          )}
        </div>
      ) : null}

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      {message ? <Alert tone="success" className="mb-4">{message}</Alert> : null}
      {issued.length > 0 ? (
        <Alert tone="success" title="Receipt issued" className="mb-4">
          {issued.map((item) => (
            <p key={item.payment_id || item.receipt_number} className="font-mono">
              {item.receipt_number} · {formatPkr(item.amount)}
            </p>
          ))}
          <Button className="mt-3" variant="outline" size="sm" onClick={() => setIssued([])}>
            Dismiss
          </Button>
        </Alert>
      ) : null}

      <MonthlyFeeCards
        stats={stats}
        year={year}
        month={month}
        loading={loading}
        showHeading={false}
        statusFilter={statusFilter}
        onFilter={applyStatusFilter}
      />

      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            id="feeSearch"
            className="pl-9"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(1)
            }}
            placeholder="Search members…"
            aria-label="Search members"
          />
        </div>
        <Select
          id="feeArea"
          className="lg:w-48"
          value={areaFilter}
          onChange={(event) => {
            setAreaFilter(event.target.value)
            setPage(1)
          }}
          aria-label="Filter by area"
        >
          <option value="all">All Areas</option>
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
            </option>
          ))}
        </Select>
        <Select
          id="feeStatus"
          className="lg:w-48"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value)
            setPage(1)
          }}
          aria-label="Filter by payment status"
        >
          <option value="all">All Status</option>
          <option value="paid">Paid</option>
          <option value="unpaid">Unpaid</option>
          <option value="partial">Partially Paid</option>
          <option value="multiple">Multiple unpaid months</option>
        </Select>
        <Button
          variant="outline"
          className="shrink-0"
          onClick={() =>
            exportMonthlyFeeCsv(
              filtered,
              `fees-${year}-${String(month).padStart(2, '0')}.csv`,
            )
          }
          disabled={filtered.length === 0}
        >
          <Download className="size-4" />
          Download list
        </Button>
      </div>

      <div className={`mt-5 ${panelOpen ? 'xl:grid xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start xl:gap-4' : ''}`}>
        <div ref={tableRef} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {loading ? (
            <Spinner label="Loading fee records" />
          ) : bills.length === 0 ? (
            <Alert tone="info">
              No {periodLabel(Number(year), Number(month))} bills yet.
              {isOps
                ? ' Save the due day above if needed, then create this month’s bills. That does not add a new tap.'
                : ' Ask committee staff to create this month’s bills, then take the payment.'}
            </Alert>
          ) : (
            <>
              <p className="mb-3 text-sm font-medium text-brand-900">
                {statusFilter === 'paid'
                  ? `Paid members in ${periodLabel(Number(year), Number(month))}`
                  : statusFilter === 'unpaid'
                    ? `Unpaid members in ${periodLabel(Number(year), Number(month))}`
                    : statusFilter === 'partial'
                      ? `Partially paid members in ${periodLabel(Number(year), Number(month))}`
                      : statusFilter === 'multiple'
                        ? 'Members with more than one unpaid month'
                        : `All billed members in ${periodLabel(Number(year), Number(month))}`}
              </p>
              <Table
                className="border-0"
                columns={columns}
                rows={paged}
                empty="No members match these filters."
                onRowClick={(row) => openProfile(row.member_id)}
                isRowSelected={(row) => row.member_id === profileMemberId}
              />
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-600">
                  Showing {rangeStart}–{rangeEnd} of {filtered.length} members
                </p>
                <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} className="mt-0 justify-end" />
              </div>
            </>
          )}
        </div>

        {panelOpen ? (
          <>
            <button
              type="button"
              className="fixed inset-0 z-30 bg-brand-950/40 xl:hidden"
              aria-label="Close member details"
              onClick={closeProfile}
            />
            <aside className="fixed inset-y-0 right-0 z-40 flex h-full min-h-0 w-full max-w-md flex-col overflow-hidden border-l border-slate-200 bg-white shadow-xl xl:sticky xl:top-20 xl:z-0 xl:h-[calc(100vh-6rem)] xl:max-h-[calc(100vh-6rem)] xl:max-w-none xl:rounded-2xl xl:border xl:shadow-sm">
              <MemberFeeProfile
                member={profileData.member}
                bills={profileData.bills}
                connections={profileData.connections}
                throughYear={year}
                loading={profileLoading}
                onRecord={openPay}
                onClose={closeProfile}
              />
            </aside>
          </>
        ) : null}
      </div>

      <Modal
        open={payBills.length > 0}
        title="Record payment"
        onClose={() => setPayBills([])}
        className="max-w-lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setPayBills([])}>
              Cancel
            </Button>
            <Button type="submit" form="monthly-collect-form" disabled={saving}>
              {saving ? 'Saving…' : 'Issue receipt'}
            </Button>
          </>
        }
      >
        <form id="monthly-collect-form" className="space-y-4" onSubmit={handleCollect}>
          <p className="text-sm text-slate-600">
            Tick the month this money is for. One month never pays another month.
          </p>
          <div className="space-y-3">
            {payBills.map((bill) => {
              const checked = selectedBillIds.includes(bill.id)
              return (
                <div key={bill.id} className="rounded-lg border border-slate-200 p-3">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 size-4"
                      checked={checked}
                      onChange={() => toggleBill(bill.id)}
                    />
                    <span>
                      <span className="block font-medium text-brand-950">
                        {periodLabel(bill.period_year, bill.period_month)}
                      </span>
                      <span className="text-sm text-slate-600">
                        {bill.members?.full_name} ({bill.members?.member_code}) · remaining{' '}
                        {formatPkr(remainingBalance(bill))}
                      </span>
                    </span>
                  </label>
                  {checked ? (
                    <div className="mt-3">
                      <Label htmlFor={`amount-${bill.id}`}>Amount for this month (PKR)</Label>
                      <Input
                        id={`amount-${bill.id}`}
                        type="number"
                        min="0.01"
                        step="0.01"
                        max={remainingBalance(bill)}
                        value={amounts[bill.id] || ''}
                        onChange={(event) =>
                          setAmounts((current) => ({ ...current, [bill.id]: event.target.value }))
                        }
                        required
                      />
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
          <div>
            <Label htmlFor="collectDate">Payment date</Label>
            <Input
              id="collectDate"
              type="date"
              value={form.collectedOn}
              max={todayIsoDate()}
              onChange={(event) => setForm((current) => ({ ...current, collectedOn: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="collectMethod">Payment method</Label>
            <Select
              id="collectMethod"
              value={form.method}
              onChange={(event) => setForm((current) => ({ ...current, method: event.target.value }))}
            >
              {Object.values(PAYMENT_METHODS).map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_METHOD_LABELS[method]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="collectNotes" optional>
              Notes
            </Label>
            <Textarea
              id="collectNotes"
              rows={2}
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}
