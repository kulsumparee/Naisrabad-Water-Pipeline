import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { StatCard } from '../../components/common/StatCard'
import { Alert } from '../../components/ui/Alert'
import { Card, CardHeader } from '../../components/ui/Card'
import { Label } from '../../components/ui/Label'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { useAuth } from '../../context/useAuth'
import { supabase } from '../../lib/supabase'
import {
  COMPLAINT_STATUS_LABELS,
  CONNECTION_STATUS_LABELS,
  ROLES,
} from '../../utils/constants'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'

function currentPeriod() {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

export function ReportsPage() {
  const { profile } = useAuth()
  const isOps = profile?.role === ROLES.SUPER_ADMIN || profile?.role === ROLES.COMMITTEE
  const initial = currentPeriod()
  const [year, setYear] = useState(String(initial.year))
  const [month, setMonth] = useState(String(initial.month))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [members, setMembers] = useState([])
  const [connections, setConnections] = useState([])
  const [payments, setPayments] = useState([])
  const [bills, setBills] = useState([])
  const [complaints, setComplaints] = useState([])

  useEffect(() => {
    let mounted = true

    async function load() {
      const yearStart = new Date(Number(year), 0, 1)
      const yearEnd = new Date(Number(year) + 1, 0, 1)

      const requests = [
        supabase.from('members').select('id, area_id, is_active, areas(name)'),
        supabase.from('connections').select('id, status, category, area_id, areas(name)'),
        supabase
          .from('payments')
          .select('id, amount, collected_at, kind, members(area_id, areas(name))')
          .gte('collected_at', yearStart.toISOString())
          .lt('collected_at', yearEnd.toISOString()),
        supabase
          .from('bills')
          .select('id, amount_due, late_fee, amount_paid, status, members(area_id, areas(name))')
          .neq('status', 'paid'),
      ]
      if (isOps) {
        requests.push(supabase.from('complaints').select('id, status, area_id, areas(name)'))
      }

      const [memberRows, connectionRows, paymentRows, billRows, complaintRows] = await Promise.all(requests)
      if (!mounted) return

      const firstError =
        memberRows.error ||
        connectionRows.error ||
        paymentRows.error ||
        billRows.error ||
        complaintRows?.error
      if (firstError) {
        setError(firstError.message)
      } else {
        setError('')
        setMembers(memberRows.data || [])
        setConnections(connectionRows.data || [])
        setPayments(paymentRows.data || [])
        setBills(billRows.data || [])
        setComplaints(complaintRows?.data || [])
      }
      setLoading(false)
    }

    load()
    return () => {
      mounted = false
    }
  }, [year, month, isOps])

  const monthPayments = useMemo(() => {
    const start = new Date(Number(year), Number(month) - 1, 1).getTime()
    const end = new Date(Number(year), Number(month), 1).getTime()
    return payments.filter((row) => {
      const time = new Date(row.collected_at).getTime()
      return time >= start && time < end
    })
  }, [payments, year, month])

  const monthTotal = monthPayments.reduce((sum, row) => sum + Number(row.amount || 0), 0)
  const yearTotal = payments.reduce((sum, row) => sum + Number(row.amount || 0), 0)
  const outstandingTotal = bills.reduce((sum, row) => sum + remainingBalance(row), 0)

  const membersByArea = useMemo(() => {
    const groups = new Map()
    members.forEach((row) => {
      const name = row.areas?.name || 'Unassigned'
      const current = groups.get(name) || { id: name, area: name, households: 0, active: 0 }
      current.households += 1
      if (row.is_active) current.active += 1
      groups.set(name, current)
    })
    return [...groups.values()].sort((left, right) => left.area.localeCompare(right.area))
  }, [members])

  const connectionsByStatus = useMemo(() => {
    const groups = new Map()
    connections.forEach((row) => {
      const current = groups.get(row.status) || { id: row.status, status: row.status, count: 0 }
      current.count += 1
      groups.set(row.status, current)
    })
    return [...groups.values()]
  }, [connections])

  const collectionsByArea = useMemo(() => {
    const groups = new Map()
    monthPayments.forEach((row) => {
      const name = row.members?.areas?.name || 'Unassigned'
      const current = groups.get(name) || { id: name, area: name, amount: 0 }
      current.amount += Number(row.amount || 0)
      groups.set(name, current)
    })
    return [...groups.values()].sort((left, right) => right.amount - left.amount)
  }, [monthPayments])

  const outstandingByArea = useMemo(() => {
    const groups = new Map()
    bills.forEach((row) => {
      const name = row.members?.areas?.name || 'Unassigned'
      const current = groups.get(name) || { id: name, area: name, amount: 0, bills: 0 }
      current.amount += remainingBalance(row)
      current.bills += 1
      groups.set(name, current)
    })
    return [...groups.values()].sort((left, right) => right.amount - left.amount)
  }, [bills])

  const years = Array.from({ length: 6 }, (_, index) => String(initial.year - index))

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Member, connection, collection and outstanding summaries from saved records. Amounts come from bills and payments already in the system. CNIC is never included."
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="reportYear">Year</Label>
            <Select id="reportYear" value={year} onChange={(event) => setYear(event.target.value)}>
              {years.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="reportMonth">Month</Label>
            <Select id="reportMonth" value={month} onChange={(event) => setMonth(event.target.value)}>
              {Array.from({ length: 12 }, (_, index) => (
                <option key={index + 1} value={String(index + 1)}>
                  {periodLabel(Number(year), index + 1).replace(` ${year}`, '')}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {loading ? <Spinner label="Loading reports" className="mb-4" /> : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Households" value={loading ? '—' : String(members.length)} hint="Registered members" />
        <StatCard
          label={`${periodLabel(Number(year), Number(month))} collections`}
          value={loading ? '—' : formatPkr(monthTotal)}
          hint="Payments recorded in the selected month"
        />
        <StatCard
          label={`${year} collections`}
          value={loading ? '—' : formatPkr(yearTotal)}
          hint="All payments in the selected year"
        />
        <StatCard
          label="Outstanding"
          value={loading ? '—' : formatPkr(outstandingTotal)}
          hint="Unpaid, partial and overdue balances"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Households by village area" />
          <Table
            columns={[
              { key: 'area', label: 'Area' },
              { key: 'households', label: 'Households' },
              { key: 'active', label: 'Active' },
            ]}
            rows={membersByArea}
            empty="No members yet."
          />
        </Card>
        <Card>
          <CardHeader title="Connections by status" />
          <Table
            columns={[
              {
                key: 'status',
                label: 'Status',
                render: (row) => CONNECTION_STATUS_LABELS[row.status] || row.status,
              },
              { key: 'count', label: 'Count' },
            ]}
            rows={connectionsByStatus}
            empty="No connections yet."
          />
        </Card>
        <Card>
          <CardHeader title={`Collections by area · ${periodLabel(Number(year), Number(month))}`} />
          <Table
            columns={[
              { key: 'area', label: 'Area' },
              { key: 'amount', label: 'Collected', render: (row) => formatPkr(row.amount) },
            ]}
            rows={collectionsByArea}
            empty="No payments in this month."
          />
        </Card>
        <Card>
          <CardHeader title="Outstanding by area" />
          <Table
            columns={[
              { key: 'area', label: 'Area' },
              { key: 'bills', label: 'Open bills' },
              { key: 'amount', label: 'Balance', render: (row) => formatPkr(row.amount) },
            ]}
            rows={outstandingByArea}
            empty="No outstanding bills."
          />
        </Card>
        {isOps ? (
          <Card className="lg:col-span-2">
            <CardHeader title="Open complaints" description="Visible to committee and Super Admin only." />
            <Table
              columns={[
                { key: 'area', label: 'Area', render: (row) => row.areas?.name || 'Unassigned' },
                {
                  key: 'status',
                  label: 'Status',
                  render: (row) => COMPLAINT_STATUS_LABELS[row.status] || row.status,
                },
              ]}
              rows={complaints.filter((row) => row.status === 'open' || row.status === 'investigating')}
              empty="No open complaints."
            />
          </Card>
        ) : null}
      </div>
    </div>
  )
}
