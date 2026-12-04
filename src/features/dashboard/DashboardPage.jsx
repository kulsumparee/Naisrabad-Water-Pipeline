import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CalendarDays,
  CircleAlert,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Receipt,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react'
import { StatCard } from '../../components/common/StatCard'
import { Alert } from '../../components/ui/Alert'
import { Card, CardHeader } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { useAuth } from '../../context/useAuth'
import { supabase } from '../../lib/supabase'
import { ROLES, WEEKDAY_LABELS } from '../../utils/constants'
import { formatTime } from '../../utils/datetime'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'
import { PeriodPicker } from '../billing/PeriodPicker'
import {
  feeAreaName,
  isOpenBillStatus,
  loadMonthlyFeeBundle,
  summarizeMonthlyFees,
} from '../billing/monthlyFees'
import { countPendingSubmissions } from '../payments/paymentSubmissions'

const JS_WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

function currentPeriod() {
  const now = new Date()
  return { year: String(now.getFullYear()), month: String(now.getMonth() + 1) }
}

export function DashboardPage() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const isOps = profile?.role === ROLES.SUPER_ADMIN || profile?.role === ROLES.COMMITTEE
  const isCashier = profile?.role === ROLES.CASHIER
  const initial = currentPeriod()
  const [feeYear, setFeeYear] = useState(initial.year)
  const [feeMonth, setFeeMonth] = useState(initial.month)
  const [loading, setLoading] = useState(true)
  const [feeLoading, setFeeLoading] = useState(true)
  const [error, setError] = useState('')
  const [households, setHouseholds] = useState(0)
  const [pendingTaps, setPendingTaps] = useState(0)
  const [openComplaints, setOpenComplaints] = useState(0)
  const [slots, setSlots] = useState([])
  const [feeBills, setFeeBills] = useState([])
  const [feeOpenBills, setFeeOpenBills] = useState([])
  const [feeActiveMembers, setFeeActiveMembers] = useState(new Set())
  const [pendingProofs, setPendingProofs] = useState(0)
  const [todayWeekday] = useState(() => JS_WEEKDAYS[new Date().getDay()])

  useEffect(() => {
    let mounted = true

    async function load() {
      const requests = [
        supabase.from('members').select('id', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('connections').select('id', { count: 'exact', head: true }).eq('status', 'applied'),
        supabase.from('distribution_slots').select('id, weekday, starts_at, ends_at, is_active, areas(name)').eq('is_active', true),
      ]
      if (isOps) {
        requests.push(
          supabase.from('complaints').select('id', { count: 'exact', head: true }).in('status', ['open', 'investigating']),
        )
      }

      const [members, pending, slotRows, complaintRows] = await Promise.all(requests)
      if (!mounted) return

      const firstError = members.error || pending.error || slotRows.error || complaintRows?.error
      if (firstError) {
        setError(firstError.message)
      } else {
        setHouseholds(members.count || 0)
        setPendingTaps(pending.count || 0)
        setSlots(slotRows.data || [])
        setOpenComplaints(complaintRows?.count || 0)
      }
      const proofs = await countPendingSubmissions()
      if (!mounted) return
      setPendingProofs(proofs.count)
      setLoading(false)
    }

    load()
    return () => {
      mounted = false
    }
  }, [isOps])

  useEffect(() => {
    let mounted = true
    async function loadFees() {
      setFeeLoading(true)
      const result = await loadMonthlyFeeBundle(Number(feeYear), Number(feeMonth))
      if (!mounted) return
      if (result.error) setError(result.error)
      setFeeBills(result.bills)
      setFeeOpenBills(result.openBills)
      setFeeActiveMembers(result.activeMemberIds)
      setFeeLoading(false)
    }
    loadFees()
    return () => {
      mounted = false
    }
  }, [feeYear, feeMonth])

  const todaysSlots = useMemo(
    () => slots.filter((row) => row.weekday === todayWeekday),
    [slots, todayWeekday],
  )

  const feeStats = useMemo(
    () => summarizeMonthlyFees(feeBills, feeOpenBills, feeActiveMembers),
    [feeBills, feeOpenBills, feeActiveMembers],
  )

  const unpaidPreview = useMemo(
    () => feeBills.filter((row) => isOpenBillStatus(row.status)).slice(0, 8),
    [feeBills],
  )

  const firstName = (profile?.full_name || 'there').split(' ')[0]
  const period = periodLabel(Number(feeYear), Number(feeMonth))
  const feesPath = `/admin/monthly-fees?year=${feeYear}&month=${feeMonth}`

  return (
    <div>
      <header className="mb-6">
        <p className="text-sm font-medium text-brand-700">Nasirabad water office</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-brand-950 sm:text-3xl">
          Hello, {firstName}
        </h1>
        <p className="mt-2 max-w-2xl text-base text-slate-600">
          {isCashier
            ? 'Fee Management is your daily page. Collect this month, or open All dues.'
            : 'Tap a box to start. This office list is short on purpose, so anyone in the village can use it.'}
        </p>
      </header>

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          to={`${feesPath}&view=month&status=unpaid`}
          value="Collect this month"
          hint={`Take PKR 100 for ${period}.`}
          icon={Receipt}
          active
        />
        <StatCard
          to="/admin/monthly-fees?view=dues"
          value="All dues"
          hint="Everyone who still owes, from any month."
          icon={AlertTriangle}
        />
        <StatCard
          to="/admin/payment-verification"
          value="Payment Verification"
          hint={
            pendingProofs
              ? `${pendingProofs} screenshot${pendingProofs === 1 ? '' : 's'} waiting`
              : 'Check screenshots members send from their phone.'
          }
          icon={ShieldCheck}
          active={pendingProofs > 0}
        />
        {isOps ? (
          <>
            <StatCard
              to="/admin/members"
              value="Members"
              hint="Add a household or find a name."
              icon={UserRound}
            />
            <StatCard
              to="/admin/connections"
              value="Water taps"
              hint={pendingTaps ? `${pendingTaps} waiting for approval` : 'Approve or check a tap.'}
              icon={MapPin}
            />
            <StatCard
              to="/admin/complaints"
              value="Complaints"
              hint={openComplaints ? `${openComplaints} still open` : 'Read problems from members.'}
              icon={MessageSquareWarning}
            />
          </>
        ) : null}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          to="/admin/members"
          label="Households"
          value={loading ? '—' : String(households)}
          hint="Active members"
          icon={Users}
        />
        <StatCard
          to={`${feesPath}&view=month&status=unpaid`}
          label="Unpaid this month"
          value={feeLoading ? '—' : String(feeStats.unpaidMembers)}
          hint={`Open bills in ${period}`}
          icon={CircleAlert}
        />
        <StatCard
          to={`${feesPath}&view=month`}
          label="Collected this month"
          value={feeLoading ? '—' : formatPkr(feeStats.collected)}
          hint={`Allocated to ${period}`}
          icon={Wallet}
        />
      </div>

      <Card className="mt-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <CardHeader
            className="mb-0"
            title={`Who has not paid (${period})`}
            description="Tap a name in Fees to take the payment. Paying one month never marks another month as paid."
          />
          <PeriodPicker
            idPrefix="homeFee"
            year={feeYear}
            month={feeMonth}
            onChange={(next) => {
              setFeeYear(next.year)
              setFeeMonth(next.month)
            }}
          />
        </div>
        {feeLoading ? (
          <Spinner label="Loading unpaid names" />
        ) : (
          <Table
            columns={[
              {
                key: 'member',
                label: 'Name',
                render: (row) => row.members?.full_name || '—',
              },
              {
                key: 'area',
                label: 'Area',
                render: (row) => feeAreaName(row),
              },
              {
                key: 'remaining',
                label: 'Still to pay',
                render: (row) => formatPkr(remainingBalance(row)),
              },
            ]}
            rows={unpaidPreview}
            empty={`Everyone billed for ${period} has paid, or this month’s bills are not created yet.`}
            onRowClick={(row) =>
              navigate(`/admin/monthly-fees?year=${feeYear}&month=${feeMonth}&member=${row.member_id}`)
            }
          />
        )}
        <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
          <Link to={`${feesPath}&view=month`} className="text-brand-800 hover:underline">
            Open this month
          </Link>
          <Link to="/admin/monthly-fees?view=dues" className="text-brand-800 hover:underline">
            Open all dues
          </Link>
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Water today" description="Times published for today, by area." />
        <Table
          columns={[
            { key: 'area', label: 'Area', render: (row) => row.areas?.name || '—' },
            {
              key: 'timing',
              label: 'Time',
              render: (row) => `${WEEKDAY_LABELS[row.weekday]} · ${formatTime(row.starts_at)} – ${formatTime(row.ends_at)}`,
            },
          ]}
          rows={todaysSlots}
          empty="No water time is listed for today."
        />
        {isOps ? (
          <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
            <Link to="/admin/schedules" className="inline-flex items-center gap-1 text-brand-800 hover:underline">
              <CalendarDays className="size-4" aria-hidden="true" />
              Change water times
            </Link>
            <Link to="/admin/announcements" className="inline-flex items-center gap-1 text-brand-800 hover:underline">
              <Megaphone className="size-4" aria-hidden="true" />
              Post a notice
            </Link>
            <Link to="/admin/maintenance" className="inline-flex items-center gap-1 text-brand-800 hover:underline">
              <Wrench className="size-4" aria-hidden="true" />
              Log a repair
            </Link>
          </div>
        ) : null}
      </Card>
    </div>
  )
}
