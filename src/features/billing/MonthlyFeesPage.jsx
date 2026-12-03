import { Printer, Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pagination } from '../../components/common/Pagination'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { useAuth } from '../../context/useAuth'
import { supabase } from '../../lib/supabase'
import { PAGE_SIZE, PAYMENT_METHOD_LABELS, PAYMENT_METHODS, ROLES } from '../../utils/constants'
import { cn } from '../../utils/cn'
import { todayIsoDate } from '../../utils/datetime'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { BillingPolicyForm } from './BillingPolicyForm'
import { FeeReceiptPrint } from './FeeReceiptPrint'
import { PeriodPicker } from './PeriodPicker'
import {
  buildMemberDeskRows,
  collectMemberMonths,
  feeAreaName,
  generateBillsForPeriod,
  loadFeeDesk,
} from './monthlyFees'

function currentPeriod() {
  const now = new Date()
  return { year: String(now.getFullYear()), month: String(now.getMonth() + 1) }
}

function tabFromSearch(params) {
  if (params.get('tab') === 'paid' || params.get('status') === 'paid') return 'paid'
  return 'unpaid'
}

export function MonthlyFeesPage() {
  const { profile } = useAuth()
  const isOps = profile?.role === ROLES.SUPER_ADMIN || profile?.role === ROLES.COMMITTEE
  const initial = currentPeriod()
  const [searchParams, setSearchParams] = useSearchParams()
  const [year, setYear] = useState(searchParams.get('year') || initial.year)
  const [month, setMonth] = useState(searchParams.get('month') || initial.month)
  const [tab, setTab] = useState(tabFromSearch(searchParams))
  const [members, setMembers] = useState([])
  const [openBills, setOpenBills] = useState([])
  const [areas, setAreas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [areaFilter, setAreaFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(() => new Set())
  const [method, setMethod] = useState(PAYMENT_METHODS.CASH)
  const [saving, setSaving] = useState(false)
  const [policyReady, setPolicyReady] = useState(true)
  const [dueDay, setDueDay] = useState(null)
  const [showPolicy, setShowPolicy] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [message, setMessage] = useState('')
  const [printDoc, setPrintDoc] = useState(null)

  const load = useCallback(async () => {
    setError('')
    const result = await loadFeeDesk()
    if (result.error) setError(result.error)
    setMembers(result.members)
    setOpenBills(result.openBills)
    setAreas(result.areas)
    setLoading(false)
  }, [])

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

  const memberId = searchParams.get('member')

  useEffect(() => {
    const next = { tab }
    if (memberId) next.member = memberId
    setSearchParams(next, { replace: true })
  }, [tab, memberId, setSearchParams])

  function switchTab(nextTab) {
    setTab(nextTab)
    setPage(1)
    setSelected(new Set())
    setPrintDoc(null)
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
        setMessage(`Created ${result.count} ${period} bills. Open Unpaid to collect.`)
      } else if (result.activeConnections === 0) {
        setError('No active water taps yet. Open Water taps and approve the household’s existing tap.')
      } else {
        setMessage(`${period} bills are already ready. Open Unpaid to collect.`)
      }
    } catch (generateErr) {
      setError(generateErr.message)
    } finally {
      setGenerating(false)
    }
  }

  const memberRows = useMemo(() => buildMemberDeskRows(members, openBills), [members, openBills])
  const paidRows = memberRows.filter((row) => !row.unpaid)
  const memberFilter = memberId

  const unpaidRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return (openBills || [])
      .filter((bill) => {
        if (memberFilter && bill.member_id !== memberFilter) return false
        if (areaFilter !== 'all' && bill.members?.area_id !== areaFilter) return false
        if (!needle) return true
        const haystack = [bill.members?.full_name, bill.members?.member_code, bill.members?.phone, feeAreaName(bill)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return haystack.includes(needle)
      })
      .sort((left, right) => {
        const name = (left.members?.full_name || '').localeCompare(right.members?.full_name || '')
        if (name !== 0) return name
        return left.period_year - right.period_year || left.period_month - right.period_month
      })
  }, [openBills, query, areaFilter, memberFilter])

  const paidFiltered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return paidRows.filter((row) => {
      if (areaFilter !== 'all' && row.members?.area_id !== areaFilter) return false
      if (!needle) return true
      const haystack = [row.members?.full_name, row.members?.member_code, row.members?.phone, feeAreaName(row)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [paidRows, query, areaFilter])

  const activeRows = tab === 'paid' ? paidFiltered : unpaidRows
  const pageCount = Math.max(1, Math.ceil(activeRows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paged = activeRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const rangeStart = activeRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, activeRows.length)

  const selectedBills = unpaidRows.filter((bill) => selected.has(bill.id))
  const selectedMember = selectedBills[0]?.members || null
  const total = selectedBills.reduce((sum, bill) => sum + remainingBalance(bill), 0)

  function toggleBill(bill) {
    setPrintDoc(null)
    setSelected((current) => {
      const currentBills = openBills.filter((row) => current.has(row.id))
      const sameHousehold = currentBills.every((row) => row.member_id === bill.member_id)
      const next = new Set(sameHousehold ? current : [])
      if (next.has(bill.id)) next.delete(bill.id)
      else next.add(bill.id)
      return next
    })
  }

  function receiptPayload(bills, receipts = []) {
    const first = bills[0]
    if (!first) return null
    return {
      member: first.members,
      lines: bills.map((bill) => ({
        id: bill.id,
        year: bill.period_year,
        month: bill.period_month,
        amount: remainingBalance(bill),
      })),
      total: bills.reduce((sum, bill) => sum + remainingBalance(bill), 0),
      receipts,
      method,
      collectedOn: todayIsoDate(),
    }
  }

  function printCurrent(payload) {
    const doc = payload || printDoc || receiptPayload(selectedBills)
    if (!doc) return
    setPrintDoc(doc)
    window.setTimeout(() => window.print(), 50)
  }

  async function handleCollect() {
    setError('')
    setMessage('')
    if (selectedBills.length === 0) {
      setError('Select the unpaid months they are paying.')
      return
    }
    const memberId = selectedBills[0].member_id
    if (selectedBills.some((bill) => bill.member_id !== memberId)) {
      setError('Select months for one household at a time.')
      return
    }
    setSaving(true)
    const result = await collectMemberMonths({
      memberId,
      periods: selectedBills.map((bill) => ({ year: bill.period_year, month: bill.period_month })),
      method,
      collectedOn: todayIsoDate(),
    })
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return
    }
    const doc = receiptPayload(selectedBills, result.receipts || [])
    setPrintDoc(doc)
    setSelected(new Set())
    setMessage(
      `Receipt issued for ${selectedBills[0].members?.full_name || 'this household'}: ${formatPkr(result.total)}.`,
    )
    await load()
  }

  const unpaidColumns = [
    {
      key: 'pick',
      label: '',
      render: (row) => (
        <input
          type="checkbox"
          className="size-4"
          checked={selected.has(row.id)}
          onChange={() => toggleBill(row)}
          onClick={(event) => event.stopPropagation()}
          aria-label={`Select ${periodLabel(row.period_year, row.period_month)} for ${row.members?.full_name || 'member'}`}
        />
      ),
    },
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
      key: 'month',
      label: 'Month',
      render: (row) => (
        <span>
          <span className="block">{periodLabel(row.period_year, row.period_month)}</span>
          <span className="mt-0.5 block text-xs font-medium sm:hidden">{formatPkr(remainingBalance(row))}</span>
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      className: 'hidden sm:table-cell',
      render: (row) => formatPkr(remainingBalance(row)),
    },
    {
      key: 'area',
      label: 'Area',
      className: 'hidden md:table-cell',
      render: (row) => feeAreaName(row),
    },
  ]

  const paidColumns = [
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
      key: 'status',
      label: 'Status',
      render: () => <span className="text-emerald-700">Paid</span>,
    },
  ]

  return (
    <div>
      <div className="print:hidden">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-brand-950">Fee Management</h1>
          <p className="mt-1 text-sm text-slate-600">
            Open Unpaid, tick the months they are paying, then issue and print the receipt.
          </p>
        </div>

        {isOps ? (
          <div className="mb-4">
            {policyReady && !showPolicy ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-600">
                  Monthly fee is PKR 100{dueDay ? `, due on day ${dueDay}` : ''}.{' '}
                  <button type="button" className="font-semibold text-brand-800 hover:underline" onClick={() => setShowPolicy(true)}>
                    Change due day
                  </button>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <PeriodPicker
                    idPrefix="fee"
                    year={year}
                    month={month}
                    onChange={(next) => {
                      setYear(next.year)
                      setMonth(next.month)
                      setMessage('')
                    }}
                  />
                  <Button onClick={handleGenerate} disabled={generating || !policyReady}>
                    {generating ? 'Creating…' : `Create ${periodLabel(Number(year), Number(month))} bills`}
                  </Button>
                </div>
              </div>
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

        {error ? (
          <Alert tone="danger" className="mb-4">
            {error}
          </Alert>
        ) : null}
        {message ? (
          <Alert tone="success" className="mb-4">
            <div className="flex flex-wrap items-center gap-3">
              <p>{message}</p>
              {printDoc ? (
                <Button variant="outline" size="sm" onClick={() => printCurrent(printDoc)}>
                  <Printer className="size-4" aria-hidden="true" />
                  Print receipt
                </Button>
              ) : null}
            </div>
          </Alert>
        ) : null}

        <div className="flex gap-6 border-b border-slate-200">
          <button
            type="button"
            className={cn(
              '-mb-px border-b-2 pb-2 text-sm font-semibold',
              tab === 'unpaid' ? 'border-brand-700 text-brand-950' : 'border-transparent text-slate-500 hover:text-brand-800',
            )}
            onClick={() => switchTab('unpaid')}
          >
            Unpaid ({loading ? '—' : openBills.length})
          </button>
          <button
            type="button"
            className={cn(
              '-mb-px border-b-2 pb-2 text-sm font-semibold',
              tab === 'paid' ? 'border-brand-700 text-brand-950' : 'border-transparent text-slate-500 hover:text-brand-800',
            )}
            onClick={() => switchTab('paid')}
          >
            Paid ({loading ? '—' : paidRows.length})
          </button>
        </div>

        {memberId && tab === 'unpaid' ? (
          <p className="mt-4 text-sm text-slate-600">
            Showing one household.{' '}
            <button type="button" className="font-semibold text-brand-800 hover:underline" onClick={() => setSearchParams({ tab: 'unpaid' })}>
              Show all unpaid months
            </button>
          </p>
        ) : null}

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="feeSearch"
              className="pl-9"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Search…"
              aria-label="Search members"
            />
          </div>
          <Select
            id="feeArea"
            className="sm:w-44"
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
        </div>

        <div className={`mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${tab === 'unpaid' ? 'mb-60 sm:mb-0' : ''}`}>
          {loading ? (
            <Spinner label="Loading fees" />
          ) : (
            <>
              <Table
                className="border-0"
                columns={tab === 'paid' ? paidColumns : unpaidColumns}
                rows={paged}
                empty={tab === 'paid' ? 'No paid members match this list.' : 'No unpaid months to collect.'}
                onRowClick={tab === 'unpaid' ? toggleBill : undefined}
                isRowSelected={tab === 'unpaid' ? (row) => selected.has(row.id) : undefined}
              />
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-600">
                  Showing {rangeStart}–{rangeEnd} of {activeRows.length}
                </p>
                <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} className="mt-0 justify-end" />
              </div>
            </>
          )}
        </div>

        {tab === 'unpaid' ? (
          <div className="fixed inset-x-0 bottom-0 z-20 flex flex-col gap-3 border-t border-slate-200 bg-white p-4 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] print:hidden sm:static sm:mt-4 sm:flex-row sm:items-end sm:justify-between sm:rounded-2xl sm:border sm:shadow-sm">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-950">{formatPkr(total)}</p>
              <p className="text-sm text-slate-600">
                {selectedBills.length === 0
                  ? 'Select unpaid months in the table.'
                  : `${selectedMember?.full_name || 'Household'} · ${selectedBills.length} month${
                      selectedBills.length === 1 ? '' : 's'
                    }`}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:items-end">
              <Select
                id="collectMethod"
                className="sm:w-44"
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
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => printCurrent()} disabled={selectedBills.length === 0 && !printDoc}>
                  <Printer className="size-4" aria-hidden="true" />
                  Print
                </Button>
                <Button onClick={handleCollect} disabled={saving || selectedBills.length === 0}>
                  {saving ? 'Saving…' : 'Issue receipt'}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <FeeReceiptPrint
        member={printDoc?.member}
        lines={printDoc?.lines}
        total={printDoc?.total}
        receipts={printDoc?.receipts}
        method={printDoc?.method}
        collectedOn={printDoc?.collectedOn}
      />
    </div>
  )
}
