import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Pagination } from '../../components/common/Pagination'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { supabase } from '../../lib/supabase'
import {
  BILL_STATUS_LABELS,
  BILL_STATUS_TONES,
  BILL_STATUSES,
  CONNECTION_CATEGORY_LABELS,
  PAGE_SIZE,
} from '../../utils/constants'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'
import { BillingPolicyForm } from './BillingPolicyForm'

function currentPeriod() {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

export function BillingPage() {
  const initial = currentPeriod()
  const [year, setYear] = useState(String(initial.year))
  const [month, setMonth] = useState(String(initial.month))
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const load = useCallback(async () => {
    setError('')
    await supabase.rpc('refresh_overdue_bills')
    const { data, error: loadError } = await supabase
      .from('bills')
      .select(
        'id, period_year, period_month, category, amount_due, late_fee, amount_paid, due_date, status, members(full_name, member_code), connections(connection_code)',
      )
      .order('period_year', { ascending: false })
      .order('period_month', { ascending: false })
      .order('issued_at', { ascending: false })
    if (loadError) {
      setError(loadError.message)
      setRows([])
    } else {
      setRows(data || [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false
      if (!needle) return true
      const haystack = [
        row.members?.full_name,
        row.members?.member_code,
        row.connections?.connection_code,
        periodLabel(row.period_year, row.period_month),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [rows, query, statusFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  async function handleGenerate() {
    setError('')
    setMessage('')
    setGenerating(true)
    try {
      const { data, error: generateError } = await supabase.rpc('generate_monthly_bills', {
        target_year: Number(year),
        target_month: Number(month),
      })
      if (generateError) throw generateError
      setMessage(
        data === 0
          ? `No new bills for ${periodLabel(Number(year), Number(month))}. Existing active connections may already have a bill for that month. Do not add a new connection — open Fee and record payment.`
          : `Issued ${data} unpaid bill${data === 1 ? '' : 's'} for ${periodLabel(Number(year), Number(month))} on existing active connections. Open Fee, click the member, and record payment to mark them Paid.`,
      )
      await load()
    } catch (generateErr) {
      setError(generateErr.message)
    } finally {
      setGenerating(false)
    }
  }

  const columns = [
    {
      key: 'period',
      label: 'Billing period',
      render: (row) => periodLabel(row.period_year, row.period_month),
    },
    {
      key: 'member',
      label: 'Member',
      render: (row) =>
        row.members ? `${row.members.full_name} (${row.members.member_code})` : '—',
    },
    {
      key: 'connection',
      label: 'Connection',
      render: (row) => row.connections?.connection_code || '—',
    },
    {
      key: 'category',
      label: 'Category',
      render: (row) => CONNECTION_CATEGORY_LABELS[row.category],
    },
    {
      key: 'amount',
      label: 'Amount due',
      render: (row) => formatPkr(row.amount_due + Number(row.late_fee || 0)),
    },
    {
      key: 'remaining',
      label: 'Remaining',
      render: (row) => formatPkr(remainingBalance(row)),
    },
    {
      key: 'due_date',
      label: 'Due date',
      render: (row) => new Date(row.due_date).toLocaleDateString('en-GB'),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge tone={BILL_STATUS_TONES[row.status] || 'neutral'}>
          {BILL_STATUS_LABELS[row.status]}
        </Badge>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Billing"
        description="Monthly bills use the committee’s saved fee structure. Amounts already issued are not changed when the policy is updated later."
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      {message ? <Alert tone="success" className="mb-4">{message}</Alert> : null}

      <BillingPolicyForm onSaved={() => setMessage('')} />

      <Card className="mb-4">
        <CardHeader
          title="Generate monthly bills"
          description="Creates one unpaid bill per existing active connection for the selected month. This does not add a connection. Existing bills for that month are left unchanged."
        />
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="billYear">Year</Label>
            <Input
              id="billYear"
              type="number"
              min="2020"
              max="2100"
              value={year}
              onChange={(event) => setYear(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="billMonth">Month</Label>
            <Select id="billMonth" value={month} onChange={(event) => setMonth(event.target.value)}>
              {Array.from({ length: 12 }, (_, index) => (
                <option key={index + 1} value={String(index + 1)}>
                  {new Date(2000, index, 1).toLocaleString('en-GB', { month: 'long' })}
                </option>
              ))}
            </Select>
          </div>
          <Button onClick={handleGenerate} disabled={generating}>
            {generating ? 'Generating…' : 'Generate bills'}
          </Button>
        </div>
      </Card>

      <Card className="mb-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <Label htmlFor="billSearch">Search</Label>
            <Input
              id="billSearch"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Member or connection"
            />
          </div>
          <div>
            <Label htmlFor="billStatus">Status</Label>
            <Select
              id="billStatus"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">All statuses</option>
              {Object.values(BILL_STATUSES).map((status) => (
                <option key={status} value={status}>
                  {BILL_STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      <Card>
        {loading ? (
          <Spinner label="Loading bills" />
        ) : (
          <>
            <Table
              columns={columns}
              rows={paged}
              empty="No bills yet. Save the fee structure, then generate a month."
            />
            <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  )
}
