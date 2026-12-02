import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertCircle,
  CalendarDays,
  Droplets,
  MessageSquareWarning,
  UserRound,
  Wallet,
  Wrench,
} from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { StatCard } from '../../components/common/StatCard'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Card, CardHeader } from '../../components/ui/Card'
import { Label } from '../../components/ui/Label'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { useAuth } from '../../context/useAuth'
import { supabase } from '../../lib/supabase'
import {
  BILL_STATUS_TONES,
  CONNECTION_STATUS_LABELS,
  CONNECTION_STATUS_TONES,
  FEE_STATUS_LABELS,
  ROLES,
  WEEKDAY_LABELS,
} from '../../utils/constants'
import { formatTime } from '../../utils/datetime'
import { formatPkr, remainingBalance } from '../../utils/money'
import { MonthlyFeeCards } from '../billing/MonthlyFeeCards'
import {
  feeAreaName,
  isOpenBillStatus,
  loadMonthlyFeeBundle,
  MONTH_OPTIONS,
  summarizeMonthlyFees,
  YEAR_OPTIONS,
} from '../billing/monthlyFees'

const JS_WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

function currentPeriod() {
  const now = new Date()
  return { year: String(now.getFullYear()), month: String(now.getMonth() + 1) }
}

export function DashboardPage() {
  const { profile } = useAuth()
  const isOps = profile?.role === ROLES.SUPER_ADMIN || profile?.role === ROLES.COMMITTEE
  const initial = currentPeriod()
  const [feeYear, setFeeYear] = useState(initial.year)
  const [feeMonth, setFeeMonth] = useState(initial.month)
  const [loading, setLoading] = useState(true)
  const [feeLoading, setFeeLoading] = useState(true)
  const [error, setError] = useState('')
  const [stats, setStats] = useState({
    members: 0,
    activeConnections: 0,
    pending: 0,
    collections: 0,
    outstanding: 0,
    openComplaints: 0,
    activeMaintenance: 0,
  })
  const [recent, setRecent] = useState([])
  const [slots, setSlots] = useState([])
  const [feeBills, setFeeBills] = useState([])
  const [feeOpenBills, setFeeOpenBills] = useState([])
  const [feeActiveMembers, setFeeActiveMembers] = useState(new Set())
  const [todayWeekday] = useState(() => JS_WEEKDAYS[new Date().getDay()])

  useEffect(() => {
    let mounted = true

    async function load() {
      const monthStart = new Date()
      monthStart.setDate(1)
      monthStart.setHours(0, 0, 0, 0)
      const requests = [
        supabase.from('members').select('id', { count: 'exact', head: true }),
        supabase.from('connections').select('id', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('connections').select('id', { count: 'exact', head: true }).eq('status', 'applied'),
        supabase
          .from('connections')
          .select('id, connection_code, status, created_at, members(full_name, member_code), areas(name)')
          .order('created_at', { ascending: false })
          .limit(5),
        supabase.from('payments').select('amount, collected_at').gte('collected_at', monthStart.toISOString()),
        supabase.from('bills').select('amount_due, late_fee, amount_paid, status').neq('status', 'paid'),
        supabase.from('distribution_slots').select('id, weekday, starts_at, ends_at, is_active, areas(name)').eq('is_active', true),
      ]
      if (isOps) {
        requests.push(
          supabase.from('complaints').select('id', { count: 'exact', head: true }).in('status', ['open', 'investigating']),
        )
        requests.push(
          supabase.from('maintenance_jobs').select('id', { count: 'exact', head: true }).in('status', ['planned', 'in_progress']),
        )
      }

      const [
        members,
        active,
        pending,
        connections,
        payments,
        openBills,
        slotRows,
        complaintRows,
        maintenanceRows,
      ] = await Promise.all(requests)

      if (!mounted) return

      const firstError =
        members.error ||
        active.error ||
        pending.error ||
        connections.error ||
        payments.error ||
        openBills.error ||
        slotRows.error ||
        complaintRows?.error ||
        maintenanceRows?.error
      if (firstError) {
        setError(firstError.message)
      } else {
        const collections = (payments.data || []).reduce((sum, row) => sum + Number(row.amount || 0), 0)
        const outstanding = (openBills.data || []).reduce((sum, row) => sum + remainingBalance(row), 0)
        setStats({
          members: members.count || 0,
          activeConnections: active.count || 0,
          pending: pending.count || 0,
          collections,
          outstanding,
          openComplaints: complaintRows?.count || 0,
          activeMaintenance: maintenanceRows?.count || 0,
        })
        setRecent(connections.data || [])
        setSlots(slotRows.data || [])
      }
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

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Member, connection, collection and operations totals for the Nasirabad water pipeline."
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      {loading ? <Spinner label="Loading dashboard" className="mb-6" /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Registered members"
          value={loading ? '—' : String(stats.members)}
          hint="Household records"
          icon={UserRound}
        />
        <StatCard
          label="Active connections"
          value={loading ? '—' : String(stats.activeConnections)}
          hint="Approved and in service"
          icon={Droplets}
        />
        <StatCard
          label="Pending applications"
          value={loading ? '—' : String(stats.pending)}
          hint="Awaiting committee review"
          icon={AlertCircle}
        />
        <StatCard
          label="Monthly collections"
          value={loading ? '—' : formatPkr(stats.collections)}
          hint="Payments recorded this calendar month"
          icon={Wallet}
        />
        <StatCard
          label="Outstanding payments"
          value={loading ? '—' : formatPkr(stats.outstanding)}
          hint="Unpaid, partial and overdue balances"
          icon={Wallet}
        />
        <StatCard
          label="Today’s water times"
          value={loading ? '—' : String(todaysSlots.length)}
          hint="Active distribution slots for today"
          icon={CalendarDays}
        />
        {isOps ? (
          <>
            <StatCard
              label="Open complaints"
              value={loading ? '—' : String(stats.openComplaints)}
              hint="Open and investigating"
              icon={MessageSquareWarning}
            />
            <StatCard
              label="Maintenance in hand"
              value={loading ? '—' : String(stats.activeMaintenance)}
              hint="Planned and in progress"
              icon={Wrench}
            />
          </>
        ) : null}
        <StatCard
          label="Recent activities"
          value={loading ? '—' : String(recent.length)}
          hint="Latest connection records"
          icon={Activity}
        />
      </div>

      <Card className="mt-6">
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:max-w-md">
          <div>
            <Label htmlFor="dashboardFeeYear">Billing year</Label>
            <Select id="dashboardFeeYear" value={feeYear} onChange={(event) => setFeeYear(event.target.value)}>
              {YEAR_OPTIONS.map((option) => (
                <option key={option} value={String(option)}>
                  {option}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="dashboardFeeMonth">Billing month</Label>
            <Select id="dashboardFeeMonth" value={feeMonth} onChange={(event) => setFeeMonth(event.target.value)}>
              {MONTH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <MonthlyFeeCards
          stats={feeStats}
          year={feeYear}
          month={feeMonth}
          loading={feeLoading}
          showLink
        />
        <div className="mt-6">
          <CardHeader
            title="Unpaid this month"
            description="Open January stays unpaid even if a later month is collected. Open the full list for search and payment recording."
          />
          <Table
            columns={[
              {
                key: 'member',
                label: 'Member',
                render: (row) =>
                  row.members ? `${row.members.full_name} (${row.members.member_code})` : '—',
              },
              {
                key: 'area',
                label: 'Area',
                render: (row) => feeAreaName(row),
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <Badge tone={BILL_STATUS_TONES[row.status] || 'neutral'}>
                    {row.status === 'overdue' ? 'Unpaid (overdue)' : FEE_STATUS_LABELS[row.status]}
                  </Badge>
                ),
              },
              {
                key: 'remaining',
                label: 'Remaining',
                render: (row) => formatPkr(remainingBalance(row)),
              },
            ]}
            rows={unpaidPreview}
            empty={
              feeLoading
                ? 'Loading monthly fees…'
                : 'No unpaid bills for this month. Generate bills on Billing after the fee policy is saved.'
            }
          />
        </div>
      </Card>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Today’s distribution"
            description="Active water times published for today, by village area."
          />
          <Table
            columns={[
              { key: 'area', label: 'Village area', render: (row) => row.areas?.name || '—' },
              { key: 'weekday', label: 'Day', render: (row) => WEEKDAY_LABELS[row.weekday] },
              {
                key: 'timing',
                label: 'Timing',
                render: (row) => `${formatTime(row.starts_at)} – ${formatTime(row.ends_at)}`,
              },
            ]}
            rows={todaysSlots}
            empty="No water times are published for today."
          />
        </Card>
        <Card>
          <CardHeader
            title="Recent connection activity"
            description="Latest applications and approved connections."
          />
          <Table
            columns={[
              {
                key: 'connection_code',
                label: 'Connection',
                render: (row) => row.connection_code || 'Application',
              },
              {
                key: 'member',
                label: 'Member',
                render: (row) =>
                  row.members ? `${row.members.full_name} (${row.members.member_code})` : '—',
              },
              {
                key: 'area',
                label: 'Area',
                render: (row) => row.areas?.name || '—',
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <Badge tone={CONNECTION_STATUS_TONES[row.status] || 'neutral'}>
                    {CONNECTION_STATUS_LABELS[row.status]}
                  </Badge>
                ),
              },
            ]}
            rows={recent}
            empty="No connection records yet."
          />
        </Card>
      </div>
    </div>
  )
}
