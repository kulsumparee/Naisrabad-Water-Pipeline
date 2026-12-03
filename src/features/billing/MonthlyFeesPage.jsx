import { Search, UserRound, UserX } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pagination } from '../../components/common/Pagination'
import { StatCard } from '../../components/common/StatCard'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { useAuth } from '../../context/useAuth'
import { supabase } from '../../lib/supabase'
import { PAGE_SIZE, ROLES } from '../../utils/constants'
import { formatPkr, periodLabel } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { BillingPolicyForm } from './BillingPolicyForm'
import { MemberFeeProfile } from './MemberFeeProfile'
import { PeriodPicker } from './PeriodPicker'
import {
  buildMemberDeskRows,
  feeAreaName,
  generateBillsForPeriod,
  loadFeeDesk,
  loadMemberFeeProfile,
  memberInitials,
  unpaidMonthLabels,
} from './monthlyFees'

function currentPeriod() {
  const now = new Date()
  return { year: String(now.getFullYear()), month: String(now.getMonth() + 1) }
}

function statusFromSearch(value) {
  if (value === 'paid' || value === 'unpaid') return value
  return 'all'
}

export function MonthlyFeesPage() {
  const { profile } = useAuth()
  const isOps = profile?.role === ROLES.SUPER_ADMIN || profile?.role === ROLES.COMMITTEE
  const initial = currentPeriod()
  const [searchParams, setSearchParams] = useSearchParams()
  const [year, setYear] = useState(searchParams.get('year') || initial.year)
  const [month, setMonth] = useState(searchParams.get('month') || initial.month)
  const [members, setMembers] = useState([])
  const [openBills, setOpenBills] = useState([])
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
  const [issued, setIssued] = useState([])
  const [generating, setGenerating] = useState(false)
  const [message, setMessage] = useState('')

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

  useEffect(() => {
    const next = {}
    if (statusFilter !== 'all') next.status = statusFilter
    if (profileMemberId) next.member = profileMemberId
    setSearchParams(next, { replace: true })
  }, [statusFilter, profileMemberId, setSearchParams])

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
    setStatusFilter(nextStatus)
    setPage(1)
    setProfileMemberId(null)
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
        setMessage(`Created ${result.count} ${period} bills. Click an unpaid name to collect.`)
      } else if (result.activeConnections === 0) {
        setError('No active water taps yet. Open Water taps and approve the household’s existing tap.')
      } else {
        setMessage(`${period} bills are already ready. Click an unpaid name to collect.`)
      }
    } catch (generateErr) {
      setError(generateErr.message)
    } finally {
      setGenerating(false)
    }
  }

  const rows = useMemo(() => buildMemberDeskRows(members, openBills), [members, openBills])
  const paidCount = rows.filter((row) => !row.unpaid).length
  const unpaidCount = rows.filter((row) => row.unpaid).length

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (statusFilter === 'paid' && row.unpaid) return false
      if (statusFilter === 'unpaid' && !row.unpaid) return false
      if (areaFilter !== 'all' && row.members?.area_id !== areaFilter) return false
      if (!needle) return true
      const haystack = [row.members?.full_name, row.members?.member_code, row.members?.phone, feeAreaName(row)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [rows, query, statusFilter, areaFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const rangeStart = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filtered.length)
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const panelOpen = Boolean(profileMemberId)

  async function handleCollected(result) {
    setIssued(result.receipts || [])
    const refreshed = await loadMemberFeeProfile(profileMemberId)
    setProfileData({
      member: refreshed.member,
      bills: refreshed.bills,
      connections: refreshed.connections,
    })
    await load()
  }

  const columns = [
    {
      key: 'name',
      label: 'Name',
      render: (row) => (
        <span className="flex items-center gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-semibold text-white">
            {memberInitials(row.members?.full_name)}
          </span>
          <span>
            <span className="block font-medium">{row.members?.full_name || '—'}</span>
            <span className="text-xs text-slate-500">{row.members?.member_code || ''}</span>
            <span className="mt-0.5 block text-xs text-slate-500 md:hidden">{feeAreaName(row)}</span>
            {row.unpaid ? (
              <span className="mt-0.5 block text-xs font-medium text-brand-950 sm:hidden">
                {formatPkr(row.remaining)}
              </span>
            ) : null}
          </span>
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'Phone',
      className: panelOpen ? 'hidden' : 'hidden lg:table-cell',
      render: (row) => (row.members?.phone ? formatPakistanMobile(row.members.phone) : '—'),
    },
    {
      key: 'area',
      label: 'Area',
      className: panelOpen ? 'hidden' : 'hidden lg:table-cell',
      render: (row) => feeAreaName(row),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <span className="inline-flex items-center gap-2 text-sm">
          <span className={`size-2 rounded-full ${row.unpaid ? 'bg-rose-500' : 'bg-emerald-500'}`} />
          <span className={row.unpaid ? 'text-rose-700' : 'text-emerald-700'}>{row.unpaid ? 'Unpaid' : 'Paid'}</span>
        </span>
      ),
    },
    {
      key: 'months',
      label: 'Outstanding',
      className: 'hidden sm:table-cell',
      render: (row) =>
        row.unpaid ? (
          <span>
            <span className="font-medium">{formatPkr(row.remaining)}</span>
            <span className="mt-0.5 block text-xs text-slate-500">{unpaidMonthLabels(row.bills).join(', ')}</span>
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
  ]

  return (
    <div>
      <div className={panelOpen ? 'lg:pr-[30rem]' : ''}>
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-brand-950">Fee Management</h1>
        <p className="text-sm text-slate-600">
          Click Unpaid, open a name, tap the months they are paying, then issue the receipt.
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

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      {message ? <Alert tone="success" className="mb-4">{message}</Alert> : null}
      {issued.length > 0 ? (
        <Alert tone="success" title="Receipt issued" className="mb-4">
          {issued.map((item) => (
            <p key={item.payment_id || item.receipt_number} className="font-mono">
              {item.receipt_number}
              {item.year && item.month ? ` · ${periodLabel(item.year, item.month)}` : ''} · {formatPkr(item.amount)}
            </p>
          ))}
          <Button className="mt-3" variant="outline" size="sm" onClick={() => setIssued([])}>
            Dismiss
          </Button>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Paid members"
          value={loading ? '—' : String(paidCount)}
          hint="Nothing outstanding. Click to list them."
          icon={UserRound}
          active={statusFilter === 'paid'}
          onClick={() => applyStatusFilter('paid')}
        />
        <StatCard
          label="Unpaid members"
          value={loading ? '—' : String(unpaidCount)}
          hint="Click, then open a name to collect."
          icon={UserX}
          active={statusFilter === 'unpaid'}
          onClick={() => applyStatusFilter('unpaid')}
        />
      </div>

      <div className="mt-6 space-y-3">
        <h2 className="text-lg font-semibold text-brand-900">
          {statusFilter === 'paid' ? 'Paid members' : statusFilter === 'unpaid' ? 'Unpaid members' : 'Members'}
        </h2>
        <div className="flex max-w-xl flex-col gap-3 sm:flex-row sm:items-center">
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
      </div>

      <div className="mt-4">
        <div ref={tableRef} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {loading ? (
            <Spinner label="Loading members" />
          ) : (
            <>
              <Table
                className="border-0"
                columns={columns}
                rows={paged}
                empty="No members match this list."
                onRowClick={(row) => {
                  setProfileLoading(true)
                  setProfileMemberId(row.member_id)
                }}
                isRowSelected={(row) => row.member_id === profileMemberId}
              />
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-600">
                  Showing {rangeStart}–{rangeEnd} of {filtered.length}
                </p>
                <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} className="mt-0 justify-end" />
              </div>
            </>
          )}
        </div>
      </div>
      </div>

        {panelOpen ? (
          <>
            <button
              type="button"
              className="fixed inset-0 z-30 bg-brand-950/40 lg:hidden"
              aria-label="Close member details"
              onClick={() => setProfileMemberId(null)}
            />
            <aside className="fixed inset-y-0 right-0 z-40 flex h-full min-h-0 w-full max-w-md flex-col overflow-hidden border-l border-slate-200 bg-white shadow-xl lg:top-16 lg:right-4 lg:bottom-4 lg:h-auto lg:max-h-[calc(100vh-5rem)] lg:rounded-2xl lg:border">
              <MemberFeeProfile
                member={profileData.member}
                bills={profileData.bills}
                connections={profileData.connections}
                loading={profileLoading}
                onCollected={handleCollected}
                onClose={() => setProfileMemberId(null)}
              />
            </aside>
          </>
        ) : null}
    </div>
  )
}
