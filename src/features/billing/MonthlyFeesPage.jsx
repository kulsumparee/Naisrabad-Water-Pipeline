import { AlertTriangle, CalendarDays, Download, Search, Users, Wallet } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pagination } from '../../components/common/Pagination'
import { StatCard } from '../../components/common/StatCard'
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
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { cn } from '../../utils/cn'
import { BillingPolicyForm } from './BillingPolicyForm'
import { FeeStatusPill } from './FeeStatusPill'
import { MemberFeeProfile } from './MemberFeeProfile'
import { MonthlyFeeCards } from './MonthlyFeeCards'
import { PeriodPicker } from './PeriodPicker'
import {
  countOpenBillsByMember,
  exportDuesCsv,
  exportMonthlyFeeCsv,
  feeAreaName,
  generateBillsForPeriod,
  groupOpenBillsByMember,
  isOpenBillStatus,
  latestCollection,
  loadMemberFeeProfile,
  loadMonthlyFeeBundle,
  summarizeMonthlyFees,
  summarizeOverallDues,
  unpaidMonthLabels,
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
  if (value === 'paid' || value === 'unpaid' || value === 'partial') return value
  return 'all'
}

function viewFromSearch(value) {
  return value === 'dues' ? 'dues' : 'month'
}

function matchesQuery(row, needle) {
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
}

export function MonthlyFeesPage() {
  const { profile } = useAuth()
  const isOps = profile?.role === ROLES.SUPER_ADMIN || profile?.role === ROLES.COMMITTEE
  const initial = currentPeriod()
  const [searchParams, setSearchParams] = useSearchParams()
  const [year, setYear] = useState(searchParams.get('year') || initial.year)
  const [month, setMonth] = useState(searchParams.get('month') || initial.month)
  const [view, setView] = useState(viewFromSearch(searchParams.get('view')))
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
    const next = { year, month, view }
    if (view === 'month' && statusFilter !== 'all') next.status = statusFilter
    if (profileMemberId) next.member = profileMemberId
    setSearchParams(next, { replace: true })
  }, [year, month, view, statusFilter, profileMemberId, setSearchParams])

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

  function changeView(nextView) {
    setView(nextView)
    setPage(1)
    setMessage('')
    tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function applyStatusFilter(nextStatus) {
    setView('month')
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
      setView('month')
      if (result.count > 0) {
        setMessage(`Created ${result.count} ${period} bills. Tap Take payment on a name.`)
      } else if (result.activeConnections === 0) {
        setError('No active water taps yet. Open Water taps and approve the household’s existing tap.')
      } else {
        setMessage(`${period} bills are already ready. Tap Take payment on a name.`)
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
  const duesRows = useMemo(() => groupOpenBillsByMember(openBills), [openBills])
  const duesStats = useMemo(() => summarizeOverallDues(openBills), [openBills])

  const monthFiltered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return bills.filter((row) => {
      if (areaFilter !== 'all') {
        const areaId = row.connections?.area_id || row.members?.area_id
        if (areaId !== areaFilter) return false
      }
      if (statusFilter === 'paid' && row.status !== 'paid') return false
      if (statusFilter === 'unpaid' && row.status !== 'unpaid' && row.status !== 'overdue') return false
      if (statusFilter === 'partial' && row.status !== 'partial') return false
      return matchesQuery(row, needle)
    })
  }, [bills, query, statusFilter, areaFilter])

  const duesFiltered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return duesRows.filter((row) => {
      if (areaFilter !== 'all') {
        const areaId = row.connections?.area_id || row.members?.area_id
        if (areaId !== areaFilter) return false
      }
      return matchesQuery(row, needle)
    })
  }, [duesRows, query, areaFilter])

  const activeRows = view === 'dues' ? duesFiltered : monthFiltered
  const pageCount = Math.max(1, Math.ceil(activeRows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const rangeStart = activeRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, activeRows.length)
  const paged = activeRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map((row, index) => ({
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
    setSelectedBillIds(list.map((row) => row.id))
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
      setError('Tick the month this money is for.')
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

  const monthColumns = [
    { key: 'rowNumber', label: '#' },
    {
      key: 'name',
      label: 'Name',
      render: (row) => (
        <span>
          <span className="block font-medium">{row.members?.full_name || '—'}</span>
          <span className="text-xs text-slate-500">{row.members?.member_code || ''}</span>
        </span>
      ),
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
      key: 'fee',
      label: 'This month',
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
      label: 'Paid on',
      render: (row) => {
        const latest = latestCollection(row)
        return latest ? formatDateNumeric(latest.collectedAt) : '—'
      },
    },
    {
      key: 'pay',
      label: '',
      render: (row) =>
        isOpenBillStatus(row.status) ? (
          <Button
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              openPay([row])
            }}
          >
            Take payment
          </Button>
        ) : (
          <span className="text-xs text-slate-500">{latestCollection(row)?.receiptNumber || 'Paid'}</span>
        ),
    },
  ]

  const duesColumns = [
    { key: 'rowNumber', label: '#' },
    {
      key: 'name',
      label: 'Name',
      render: (row) => (
        <span>
          <span className="block font-medium">{row.members?.full_name || '—'}</span>
          <span className="text-xs text-slate-500">{row.members?.member_code || ''}</span>
        </span>
      ),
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
      key: 'months',
      label: 'Unpaid months',
      render: (row) => (
        <span>
          <span className="font-medium">{row.bills.length}</span>
          <span className="mt-0.5 block max-w-48 truncate text-xs text-slate-500">
            {unpaidMonthLabels(row.bills).join(', ')}
          </span>
        </span>
      ),
    },
    {
      key: 'remaining',
      label: 'Still to pay',
      render: (row) => formatPkr(row.remaining),
    },
    {
      key: 'pay',
      label: '',
      render: (row) => (
        <Button
          size="sm"
          onClick={(event) => {
            event.stopPropagation()
            openPay(row.bills)
          }}
        >
          Take payment
        </Button>
      ),
    },
  ]

  const panelOpen = Boolean(profileMemberId)
  const period = periodLabel(Number(year), Number(month))

  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
            <CalendarDays className="size-6 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-brand-950">Fee Management</h1>
            <p className="mt-1 max-w-xl text-sm text-slate-600">
              All money work lives here. Take this month’s PKR 100, or see who still owes from earlier months.
            </p>
          </div>
        </div>
        <div
          className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
          role="tablist"
          aria-label="Fee lists"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'month'}
            className={cn(
              'min-h-11 rounded-lg px-4 text-sm font-semibold',
              view === 'month' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600 hover:text-brand-900',
            )}
            onClick={() => changeView('month')}
          >
            This month
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'dues'}
            className={cn(
              'min-h-11 rounded-lg px-4 text-sm font-semibold',
              view === 'dues' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600 hover:text-brand-900',
            )}
            onClick={() => changeView('dues')}
          >
            All dues
          </button>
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

      {view === 'month' ? (
        <>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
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
                {generating ? 'Creating…' : `Create ${period} bills`}
              </Button>
            ) : null}
          </div>
          <MonthlyFeeCards
            stats={stats}
            year={year}
            month={month}
            loading={loading}
            showHeading={false}
            statusFilter={statusFilter}
            onFilter={applyStatusFilter}
          />
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Members who still owe"
            value={loading ? '—' : String(duesStats.membersWhoOwe)}
            hint="Any unpaid month, not only this one"
            icon={Users}
          />
          <StatCard
            label="Unpaid months"
            value={loading ? '—' : String(duesStats.unpaidMonths)}
            hint="Bills still open"
            icon={AlertTriangle}
          />
          <StatCard
            label="Total still to pay"
            value={loading ? '—' : formatPkr(duesStats.remaining)}
            hint="All members, all months"
            icon={Wallet}
          />
        </div>
      )}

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
            placeholder="Search a name, phone or member code…"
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
          <option value="all">All areas</option>
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
            </option>
          ))}
        </Select>
        {view === 'month' ? (
          <Select
            id="feeStatus"
            className="lg:w-44"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value)
              setPage(1)
            }}
            aria-label="Filter by payment status"
          >
            <option value="all">All</option>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Part paid</option>
          </Select>
        ) : null}
        <Button
          variant="outline"
          className="shrink-0"
          onClick={() =>
            view === 'dues'
              ? exportDuesCsv(duesFiltered, 'fee-dues.csv')
              : exportMonthlyFeeCsv(monthFiltered, `fees-${year}-${String(month).padStart(2, '0')}.csv`)
          }
          disabled={activeRows.length === 0}
        >
          <Download className="size-4" />
          Download list
        </Button>
      </div>

      <div className={`mt-5 ${panelOpen ? 'xl:grid xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start xl:gap-4' : ''}`}>
        <div ref={tableRef} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {loading ? (
            <Spinner label="Loading fees" />
          ) : view === 'month' && bills.length === 0 ? (
            <Alert tone="info">
              No {period} bills yet.
              {isOps
                ? ' Save the due day if needed, then create this month’s bills.'
                : ' Ask committee staff to create this month’s bills, then take the payment.'}{' '}
              Older unpaid months are still on All dues.
            </Alert>
          ) : (
            <>
              <p className="mb-3 text-sm font-medium text-brand-900">
                {view === 'dues'
                  ? 'Everyone who still owes, any month'
                  : statusFilter === 'paid'
                    ? `Paid in ${period}`
                    : statusFilter === 'unpaid'
                      ? `Unpaid in ${period}`
                      : statusFilter === 'partial'
                        ? `Part paid in ${period}`
                        : `Everyone billed in ${period}`}
              </p>
              <Table
                className="border-0"
                columns={view === 'dues' ? duesColumns : monthColumns}
                rows={paged}
                empty={
                  view === 'dues'
                    ? 'Nobody has an unpaid bill. If this month is missing, open This month and create the bills.'
                    : 'No members match these filters. Try All dues if they owe an older month.'
                }
                onRowClick={(row) => openProfile(row.member_id)}
                isRowSelected={(row) => row.member_id === profileMemberId}
              />
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-600">
                  Showing {rangeStart}–{rangeEnd} of {activeRows.length} members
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
        title="Take payment"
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
            <Label htmlFor="collectMethod">How they paid</Label>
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
