import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { supabase } from '../../lib/supabase'
import {
  BILL_STATUS_LABELS,
  BILL_STATUS_TONES,
  CONNECTION_CATEGORY_LABELS,
} from '../../utils/constants'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'
import { SUBMISSION_STATUSES, loadMemberSubmissions } from '../payments/paymentSubmissions'
import { SubmitPaymentModal } from './SubmitPaymentModal'

export function MemberBillsPage() {
  const [rows, setRows] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [memberId, setMemberId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [payBill, setPayBill] = useState(null)

  const load = useCallback(async () => {
    setError('')
    const [bills, proofs, member] = await Promise.all([
      supabase
        .from('bills')
        .select(
          'id, period_year, period_month, category, amount_due, late_fee, amount_paid, due_date, status, connections(connection_code)',
        )
        .order('period_year', { ascending: false })
        .order('period_month', { ascending: false }),
      loadMemberSubmissions(),
      supabase.from('members').select('id').limit(1).maybeSingle(),
    ])
    if (bills.error) {
      setError(bills.error.message)
      setRows([])
    } else {
      setRows(bills.data || [])
    }
    if (proofs.error) setError(proofs.error)
    else setSubmissions(proofs.rows)
    if (member.error) setError(member.error.message)
    else setMemberId(member.data?.id || '')
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function pendingFor(bill) {
    return submissions.find(
      (row) =>
        Number(row.period_year) === Number(bill.period_year) &&
        Number(row.period_month) === Number(bill.period_month) &&
        row.status === SUBMISSION_STATUSES.PENDING,
    )
  }

  function latestFor(bill) {
    return submissions.find(
      (row) =>
        Number(row.period_year) === Number(bill.period_year) &&
        Number(row.period_month) === Number(bill.period_month),
    )
  }

  return (
    <div>
      <PageHeader
        title="My bills"
        description="What you owe and what you already paid. Send a transfer screenshot from your phone; the office checks it before marking the month paid."
      />
      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      {message ? <Alert tone="success" className="mb-4">{message}</Alert> : null}
      <Card>
        {loading ? (
          <Spinner label="Loading your bills" />
        ) : (
          <Table
            columns={[
              {
                key: 'period',
                label: 'Period',
                render: (row) => periodLabel(row.period_year, row.period_month),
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
                render: (row) => formatPkr(Number(row.amount_due) + Number(row.late_fee || 0)),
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
                key: 'pay',
                label: '',
                render: (row) => {
                  if (row.status === 'paid') return '—'
                  const pending = pendingFor(row)
                  if (pending) {
                    return <Badge tone="warning">Waiting for office</Badge>
                  }
                  const last = latestFor(row)
                  return (
                    <span className="inline-flex flex-col items-start gap-1">
                      {last?.status === 'rejected' ? (
                        <span className="text-xs text-rose-700">Screenshot not accepted</span>
                      ) : null}
                      <Button size="sm" onClick={() => setPayBill(row)}>
                        Send screenshot
                      </Button>
                    </span>
                  )
                },
              },
            ]}
            rows={rows}
            empty="No bills have been issued to your account yet."
          />
        )}
      </Card>
      <SubmitPaymentModal
        open={Boolean(payBill)}
        bill={payBill}
        memberId={memberId}
        onClose={() => setPayBill(null)}
        onSubmitted={() => {
          setPayBill(null)
          setMessage('Screenshot sent. The office will check it, then mark the month paid.')
          load()
        }}
      />
    </div>
  )
}
