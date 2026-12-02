import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { Pagination } from '../../components/common/Pagination'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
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
  BILL_STATUS_TONES,
  CONNECTION_CATEGORIES,
  CONNECTION_CATEGORY_LABELS,
  FEE_STATUS_LABELS,
  PAGE_SIZE,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  ROLES,
} from '../../utils/constants'
import { formatDate, todayIsoDate } from '../../utils/datetime'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { MemberFeeProfile } from './MemberFeeProfile'
import { MonthlyFeeCards } from './MonthlyFeeCards'
import {
  countOpenBillsByMember,
  feeAreaName,
  isOpenBillStatus,
  latestCollection,
  loadMemberFeeProfile,
  loadMonthlyFeeBundle,
  MONTH_OPTIONS,
  summarizeMonthlyFees,
  YEAR_OPTIONS,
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
  const [statusFilter, setStatusFilter] = useState('all')
  const [areaFilter, setAreaFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [profileMemberId, setProfileMemberId] = useState(null)
  const [profileData, setProfileData] = useState({ member: null, bills: [] })
  const [profileLoading, setProfileLoading] = useState(false)
  const [payBills, setPayBills] = useState([])
  const [selectedBillIds, setSelectedBillIds] = useState([])
  const [amounts, setAmounts] = useState({})
  const [form, setForm] = useState(emptyPayment)
  const [saving, setSaving] = useState(false)
  const [issued, setIssued] = useState([])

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
    setSearchParams({ year, month }, { replace: true })
  }, [year, month, setSearchParams])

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
      if (categoryFilter !== 'all' && row.category !== categoryFilter) return false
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
  }, [bills, query, statusFilter, areaFilter, categoryFilter, openCounts])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  async function openProfile(memberId) {
    setProfileMemberId(memberId)
    setProfileLoading(true)
    const result = await loadMemberFeeProfile(memberId)
    if (result.error) setError(result.error)
    setProfileData({ member: result.member, bills: result.bills })
    setProfileLoading(false)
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
      if (profileMemberId) await openProfile(profileMemberId)
      await load()
    } catch (payErr) {
      setError(payErr.message)
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    {
      key: 'member_code',
      label: 'Member code',
      render: (row) => row.members?.member_code || '—',
    },
    {
      key: 'name',
      label: 'Member name',
      render: (row) => row.members?.full_name || '—',
    },
    {
      key: 'phone',
      label: 'Phone number',
      render: (row) => (row.members?.phone ? formatPakistanMobile(row.members.phone) : '—'),
    },
    {
      key: 'area',
      label: 'Area',
      render: (row) => feeAreaName(row),
    },
    {
      key: 'category',
      label: 'Connection type',
      render: (row) => CONNECTION_CATEGORY_LABELS[row.category] || '—',
    },
    {
      key: 'period',
      label: 'Billing month',
      render: (row) => periodLabel(row.period_year, row.period_month),
    },
    {
      key: 'fee',
      label: 'Monthly fee',
      render: (row) => formatPkr(Number(row.amount_due) + Number(row.late_fee || 0)),
    },
    {
      key: 'paid',
      label: 'Amount paid',
      render: (row) => formatPkr(row.amount_paid),
    },
    {
      key: 'remaining',
      label: 'Remaining balance',
      render: (row) => formatPkr(remainingBalance(row)),
    },
    {
      key: 'status',
      label: 'Payment status',
      render: (row) => (
        <span className="inline-flex flex-col gap-1">
          <Badge tone={BILL_STATUS_TONES[row.status] || 'neutral'}>
            {row.status === 'overdue' ? 'Unpaid (overdue)' : FEE_STATUS_LABELS[row.status]}
          </Badge>
          {(openCounts.get(row.member_id) || 0) >= 2 ? (
            <span className="text-xs text-rose-700">{openCounts.get(row.member_id)} unpaid months</span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'date',
      label: 'Payment date',
      render: (row) => {
        const latest = latestCollection(row)
        return latest ? formatDate(latest.collectedAt) : '—'
      },
    },
    {
      key: 'receipt',
      label: 'Receipt number',
      render: (row) => latestCollection(row)?.receiptNumber || '—',
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <span className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={(event) => {
              event.stopPropagation()
              openProfile(row.member_id)
            }}
          >
            History
          </Button>
          {isOpenBillStatus(row.status) ? (
            <Button
              size="sm"
              onClick={(event) => {
                event.stopPropagation()
                openPay([row])
              }}
            >
              Record payment
            </Button>
          ) : null}
        </span>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Monthly fees"
        description="Track each household’s water fee month by month. Paying January never marks February as paid. CNIC is not shown."
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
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

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="feeYear">Year</Label>
            <Select
              id="feeYear"
              value={year}
              onChange={(event) => {
                setYear(event.target.value)
                setPage(1)
              }}
            >
              {YEAR_OPTIONS.map((option) => (
                <option key={option} value={String(option)}>
                  {option}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="feeMonth">Month</Label>
            <Select
              id="feeMonth"
              value={month}
              onChange={(event) => {
                setMonth(event.target.value)
                setPage(1)
              }}
            >
              {MONTH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="feeStatus">Payment status</Label>
            <Select
              id="feeStatus"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">All statuses</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partially Paid</option>
              <option value="multiple">Multiple unpaid months</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="feeCategory">Connection type</Label>
            <Select
              id="feeCategory"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">Residential and commercial</option>
              {Object.values(CONNECTION_CATEGORIES).map((category) => (
                <option key={category} value={category}>
                  {CONNECTION_CATEGORY_LABELS[category]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="feeArea">Area</Label>
            <Select
              id="feeArea"
              value={areaFilter}
              onChange={(event) => {
                setAreaFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">All village areas</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <Label htmlFor="feeSearch">Search</Label>
            <Input
              id="feeSearch"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Member name or member code"
            />
          </div>
        </div>
      </Card>

      <div className="mb-6">
        <MonthlyFeeCards stats={stats} year={year} month={month} loading={loading} />
      </div>

      {loading ? (
        <Spinner label="Loading monthly fee records" />
      ) : bills.length === 0 ? (
        <Alert tone="info">
          No bills for {periodLabel(Number(year), Number(month))}.{' '}
          {isOps ? (
            <>
              Save the fee policy if needed, then{' '}
              <Link to="/admin/billing" className="font-medium text-brand-800 underline">
                generate this month on Billing
              </Link>
              . Amounts are not invented here.
            </>
          ) : (
            'Ask committee staff to generate this month after the fee policy is saved.'
          )}
        </Alert>
      ) : (
        <Card>
          <Table
            columns={columns}
            rows={paged}
            empty="No members match these filters."
            onRowClick={(row) => openProfile(row.member_id)}
          />
          <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} />
        </Card>
      )}

      <Modal
        open={Boolean(profileMemberId)}
        title="Member payment history"
        onClose={() => setProfileMemberId(null)}
        className="max-w-4xl"
      >
        <MemberFeeProfile
          member={profileData.member}
          bills={profileData.bills}
          loading={profileLoading}
          onRecord={openPay}
        />
      </Modal>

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
            Select the month or months this money is for. Each selected month is recorded separately
            and never marks another month as paid.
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
