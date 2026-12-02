import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Pagination } from '../../components/common/Pagination'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { Textarea } from '../../components/ui/Textarea'
import { supabase } from '../../lib/supabase'
import {
  BILL_STATUS_LABELS,
  BILL_STATUS_TONES,
  PAGE_SIZE,
  PAYMENT_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
} from '../../utils/constants'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'

const emptyPayment = {
  amount: '',
  method: PAYMENT_METHODS.CASH,
  notes: '',
}

export function PaymentsPage() {
  const [bills, setBills] = useState([])
  const [receipts, setReceipts] = useState([])
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [bill, setBill] = useState(null)
  const [advanceOpen, setAdvanceOpen] = useState(false)
  const [advanceMemberId, setAdvanceMemberId] = useState('')
  const [form, setForm] = useState(emptyPayment)
  const [saving, setSaving] = useState(false)
  const [issued, setIssued] = useState(null)

  const load = useCallback(async () => {
    setError('')
    await supabase.rpc('refresh_overdue_bills')
    const [billsResult, receiptsResult, membersResult] = await Promise.all([
      supabase
        .from('bills')
        .select(
          'id, period_year, period_month, amount_due, late_fee, amount_paid, due_date, status, member_id, members(full_name, member_code, phone), connections(connection_code)',
        )
        .neq('status', 'paid')
        .order('due_date'),
      supabase
        .from('receipts')
        .select(
          'id, receipt_number, issued_at, member_id, payments(amount, kind, method), members(full_name, member_code)',
        )
        .order('issued_at', { ascending: false })
        .limit(50),
      supabase
        .from('members')
        .select('id, full_name, member_code, is_active')
        .eq('is_active', true)
        .order('full_name'),
    ])
    if (billsResult.error) setError(billsResult.error.message)
    else setBills(billsResult.data || [])
    if (receiptsResult.error) setError(receiptsResult.error.message)
    else setReceipts(receiptsResult.data || [])
    if (membersResult.error) setError(membersResult.error.message)
    else setMembers(membersResult.data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return bills
    return bills.filter((row) =>
      [
        row.members?.full_name,
        row.members?.member_code,
        row.members?.phone,
        row.connections?.connection_code,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle),
    )
  }, [bills, query])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function openCollect(row) {
    setBill(row)
    setForm({
      ...emptyPayment,
      amount: remainingBalance(row).toFixed(2),
    })
  }

  async function handleCollect(event) {
    event.preventDefault()
    setError('')
    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a payment amount greater than zero.')
      return
    }
    setSaving(true)
    try {
      const { data, error: payError } = await supabase.rpc('record_bill_payment', {
        target_bill: bill.id,
        amount,
        method: form.method,
        notes: form.notes.trim() || null,
      })
      if (payError) throw payError
      setIssued(data)
      setBill(null)
      await load()
    } catch (payErr) {
      setError(payErr.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleAdvance(event) {
    event.preventDefault()
    setError('')
    const amount = Number(form.amount)
    if (!advanceMemberId) {
      setError('Select the member paying in advance.')
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a payment amount greater than zero.')
      return
    }
    setSaving(true)
    try {
      const { data, error: payError } = await supabase.rpc('record_advance_payment', {
        target_member: advanceMemberId,
        amount,
        method: form.method,
        notes: form.notes.trim() || null,
      })
      if (payError) throw payError
      setIssued(data)
      setAdvanceOpen(false)
      setAdvanceMemberId('')
      setForm(emptyPayment)
      await load()
    } catch (payErr) {
      setError(payErr.message)
    } finally {
      setSaving(false)
    }
  }

  const billColumns = [
    {
      key: 'member',
      label: 'Member',
      render: (row) =>
        row.members ? `${row.members.full_name} (${row.members.member_code})` : '—',
    },
    {
      key: 'phone',
      label: 'Mobile',
      render: (row) => (row.members?.phone ? formatPakistanMobile(row.members.phone) : '—'),
    },
    {
      key: 'connection',
      label: 'Connection',
      render: (row) => row.connections?.connection_code || '—',
    },
    {
      key: 'period',
      label: 'Period',
      render: (row) => periodLabel(row.period_year, row.period_month),
    },
    {
      key: 'remaining',
      label: 'Remaining',
      render: (row) => formatPkr(remainingBalance(row)),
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
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <Button size="sm" onClick={() => openCollect(row)}>
          Record payment
        </Button>
      ),
    },
  ]

  const receiptColumns = [
    { key: 'receipt_number', label: 'Receipt number' },
    {
      key: 'member',
      label: 'Member',
      render: (row) =>
        row.members ? `${row.members.full_name} (${row.members.member_code})` : '—',
    },
    {
      key: 'kind',
      label: 'Type',
      render: (row) => PAYMENT_KIND_LABELS[row.payments?.kind] || '—',
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (row) => formatPkr(row.payments?.amount),
    },
    {
      key: 'issued_at',
      label: 'Collected on',
      render: (row) => new Date(row.issued_at).toLocaleString('en-GB'),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Cashiers collect against a specific unpaid bill or record an advance. Use Fee Management to see every month’s paid and unpaid status. Receipts use R-YYYY-000001. CNIC is never shown here."
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              setAdvanceOpen(true)
              setForm(emptyPayment)
            }}
          >
            Record advance
          </Button>
        }
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      {issued ? (
        <Alert tone="success" title="Receipt issued" className="mb-4">
          <p className="font-mono text-base">{issued.receipt_number}</p>
          <p className="mt-1">{formatPkr(issued.amount)}</p>
          <Button className="mt-3" variant="outline" size="sm" onClick={() => setIssued(null)}>
            Dismiss
          </Button>
        </Alert>
      ) : null}

      <Card className="mb-4">
        <Label htmlFor="paymentSearch">Search unpaid bills</Label>
        <Input
          id="paymentSearch"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setPage(1)
          }}
          placeholder="Member code, name, mobile or connection"
        />
      </Card>

      <Card className="mb-4">
        <CardHeader title="Outstanding bills" description="Full and partial collections update bill status immediately." />
        {loading ? (
          <Spinner label="Loading outstanding bills" />
        ) : (
          <>
            <Table
              columns={billColumns}
              rows={paged}
              empty="No outstanding bills. Generate a billing period first, or all current bills are paid."
            />
            <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Card>
        <CardHeader title="Recent receipts" description="Newest 50 receipts across collections and advances." />
        {loading ? (
          <Spinner label="Loading receipts" />
        ) : (
          <Table
            columns={receiptColumns}
            rows={receipts}
            empty="No receipts issued yet."
          />
        )}
      </Card>

      <Modal
        open={Boolean(bill)}
        title="Record payment"
        onClose={() => setBill(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setBill(null)}>
              Cancel
            </Button>
            <Button type="submit" form="collect-form" disabled={saving}>
              {saving ? 'Saving…' : 'Issue receipt'}
            </Button>
          </>
        }
      >
        {bill ? (
          <form id="collect-form" className="space-y-4" onSubmit={handleCollect}>
            <p className="text-sm text-slate-600">
              {bill.members?.full_name} ({bill.members?.member_code}) ·{' '}
              {bill.connections?.connection_code} · {periodLabel(bill.period_year, bill.period_month)}
            </p>
            <p className="text-sm font-medium text-brand-900">
              Remaining {formatPkr(remainingBalance(bill))}
            </p>
            <div>
              <Label htmlFor="collectAmount">Amount (PKR)</Label>
              <Input
                id="collectAmount"
                type="number"
                min="0.01"
                step="0.01"
                max={remainingBalance(bill)}
                value={form.amount}
                onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                required
              />
              <p className="mt-1 text-xs text-slate-500">
                Enter the full remaining amount or a smaller partial payment. Maximum{' '}
                {formatPkr(remainingBalance(bill))}.
              </p>
            </div>
            <div>
              <Label htmlFor="collectMethod">Method</Label>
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
        ) : null}
      </Modal>

      <Modal
        open={advanceOpen}
        title="Record advance"
        onClose={() => setAdvanceOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setAdvanceOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="advance-form" disabled={saving}>
              {saving ? 'Saving…' : 'Issue receipt'}
            </Button>
          </>
        }
      >
        <form id="advance-form" className="space-y-4" onSubmit={handleAdvance}>
          <div>
            <Label htmlFor="advanceMember">Member</Label>
            <Select
              id="advanceMember"
              value={advanceMemberId}
              onChange={(event) => setAdvanceMemberId(event.target.value)}
              required
            >
              <option value="">Select member</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name} ({member.member_code})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="advanceAmount">Amount (PKR)</Label>
            <Input
              id="advanceAmount"
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="advanceMethod">Method</Label>
            <Select
              id="advanceMethod"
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
            <Label htmlFor="advanceNotes" optional>
              Notes
            </Label>
            <Textarea
              id="advanceNotes"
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
