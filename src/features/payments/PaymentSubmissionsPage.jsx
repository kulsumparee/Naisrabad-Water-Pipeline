import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Label } from '../../components/ui/Label'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { Textarea } from '../../components/ui/Textarea'
import { supabase } from '../../lib/supabase'
import { formatDateTime } from '../../utils/datetime'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'

const SUBMISSION_SELECT = `
  id,
  member_id,
  bill_id,
  period_year,
  period_month,
  amount,
  method,
  transaction_ref,
  payer_account,
  member_note,
  proof_path,
  status,
  rejection_reason,
  submitted_at,
  reviewed_at,
  members(full_name, member_code, phone),
  bills(amount_due, late_fee, amount_paid, status),
  reviewer:profiles!payment_submissions_reviewed_by_fkey(full_name),
  payments(id, receipts(receipt_number))
`

const METHOD_LABELS = {
  jazzcash: 'JazzCash',
  easypaisa: 'Easypaisa',
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
}

const STATUS_BADGES = {
  pending_verification: { tone: 'warning', label: 'Pending verification' },
  approved: { tone: 'success', label: 'Approved' },
  rejected: { tone: 'danger', label: 'Rejected' },
}

function receiptNumber(row) {
  const receipts = row.payments?.receipts
  if (Array.isArray(receipts)) return receipts[0]?.receipt_number || null
  return receipts?.receipt_number || null
}

export function PaymentSubmissionsPage() {
  const [rows, setRows] = useState([])
  const [statusFilter, setStatusFilter] = useState('pending_verification')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selected, setSelected] = useState(null)
  const [proofUrl, setProofUrl] = useState('')
  const [proofError, setProofError] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError('')
    let query = supabase
      .from('payment_submissions')
      .select(SUBMISSION_SELECT)
      .order('submitted_at', { ascending: statusFilter === 'pending_verification' })
      .limit(200)
    if (statusFilter !== 'all') query = query.eq('status', statusFilter)
    const { data, error: loadError } = await query
    if (loadError) {
      setError(loadError.message)
      setRows([])
    } else {
      setRows(data || [])
    }
    setLoading(false)
  }, [statusFilter])

  useEffect(() => {
    load()
  }, [load])

  async function openReview(row) {
    setSelected(row)
    setRejecting(false)
    setReason('')
    setProofUrl('')
    setProofError('')
    const { data, error: signError } = await supabase.storage
      .from('payment-proofs')
      .createSignedUrl(row.proof_path, 300)
    if (signError || !data?.signedUrl) {
      setProofError('The screenshot could not be loaded. Try again in a moment.')
    } else {
      setProofUrl(data.signedUrl)
    }
  }

  function closeReview() {
    setSelected(null)
    setProofUrl('')
  }

  async function review(approve) {
    if (!selected) return
    if (!approve && reason.trim().length < 3) {
      setError('Write a short reason so the member knows what to fix.')
      return
    }
    setBusy(true)
    setError('')
    const { data, error: reviewError } = await supabase.rpc('review_payment_submission', {
      target: selected.id,
      approve,
      reason: approve ? null : reason.trim(),
    })
    setBusy(false)
    if (reviewError) {
      setError(reviewError.message)
      return
    }
    setNotice(
      approve
        ? `Approved. Receipt ${data?.receipt_number || ''} was issued and the member was notified.`
        : 'Rejected. The member was notified with your reason.',
    )
    closeReview()
    await load()
  }

  const columns = [
    {
      key: 'member',
      label: 'Member',
      render: (row) => (
        <div>
          <p className="font-medium">{row.members?.full_name || '—'}</p>
          <p className="text-xs text-slate-500">{row.members?.member_code}</p>
        </div>
      ),
    },
    {
      key: 'period',
      label: 'Month',
      render: (row) => periodLabel(row.period_year, row.period_month),
    },
    { key: 'amount', label: 'Amount', render: (row) => formatPkr(row.amount) },
    { key: 'method', label: 'Method', render: (row) => METHOD_LABELS[row.method] || row.method },
    { key: 'ref', label: 'Transaction ID', render: (row) => row.transaction_ref || '—' },
    { key: 'submitted', label: 'Submitted', render: (row) => formatDateTime(row.submitted_at) },
    {
      key: 'status',
      label: 'Status',
      render: (row) => {
        const badge = STATUS_BADGES[row.status] || { tone: 'neutral', label: row.status }
        return <Badge tone={badge.tone}>{badge.label}</Badge>
      },
    },
    {
      key: 'actions',
      label: '',
      render: (row) => (
        <Button size="sm" variant={row.status === 'pending_verification' ? 'primary' : 'outline'} onClick={() => openReview(row)}>
          {row.status === 'pending_verification' ? 'Review' : 'View'}
        </Button>
      ),
    },
  ]

  const isPending = selected?.status === 'pending_verification'
  const stillOwed = selected?.bills ? remainingBalance(selected.bills) : null

  return (
    <div>
      <PageHeader
        title="Payment proofs"
        description="Members send JazzCash, Easypaisa, bank or cash slip screenshots from the Nasirabad Water app. Check each one against your account before approving. Approval records the payment and issues a receipt."
        actions={
          <Button variant="outline" onClick={() => load()}>
            Refresh
          </Button>
        }
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      {notice ? (
        <Alert tone="success" className="mb-4">
          {notice}
        </Alert>
      ) : null}

      <Card className="mb-4">
        <div className="max-w-xs">
          <Label htmlFor="submissionStatus">Show</Label>
          <Select
            id="submissionStatus"
            value={statusFilter}
            onChange={(event) => {
              setLoading(true)
              setStatusFilter(event.target.value)
            }}
          >
            <option value="pending_verification">Waiting for review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="all">All</option>
          </Select>
        </div>
      </Card>

      <Card>
        {loading ? (
          <Spinner label="Loading payment proofs" />
        ) : (
          <Table
            columns={columns}
            rows={rows}
            empty={
              statusFilter === 'pending_verification'
                ? 'Nothing is waiting. New proofs from the member app will appear here.'
                : 'No payment proofs match this filter.'
            }
          />
        )}
      </Card>

      <Modal
        open={Boolean(selected)}
        title={isPending ? 'Review payment proof' : 'Payment proof'}
        onClose={closeReview}
        className="max-w-2xl"
        footer={
          isPending ? (
            rejecting ? (
              <>
                <Button variant="outline" onClick={() => setRejecting(false)} disabled={busy}>
                  Back
                </Button>
                <Button variant="danger" onClick={() => review(false)} disabled={busy}>
                  {busy ? 'Saving…' : 'Reject payment'}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => setRejecting(true)} disabled={busy}>
                  Reject
                </Button>
                <Button variant="secondary" onClick={() => review(true)} disabled={busy}>
                  {busy ? 'Approving…' : 'Approve and issue receipt'}
                </Button>
              </>
            )
          ) : null
        }
      >
        {selected ? (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-slate-500">Member</dt>
                <dd className="font-medium">
                  {selected.members?.full_name} · {selected.members?.member_code}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Month</dt>
                <dd className="font-medium">{periodLabel(selected.period_year, selected.period_month)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Amount sent</dt>
                <dd className="font-medium">{formatPkr(selected.amount)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Still owed on this month</dt>
                <dd className="font-medium">{stillOwed === null ? '—' : formatPkr(stillOwed)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Method</dt>
                <dd className="font-medium">{METHOD_LABELS[selected.method] || selected.method}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Transaction ID</dt>
                <dd className="font-mono">{selected.transaction_ref || '—'}</dd>
              </div>
              {selected.payer_account ? (
                <div>
                  <dt className="text-slate-500">Sent from</dt>
                  <dd className="font-medium">{selected.payer_account}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-slate-500">Submitted</dt>
                <dd className="font-medium">{formatDateTime(selected.submitted_at)}</dd>
              </div>
              {selected.member_note ? (
                <div className="col-span-2">
                  <dt className="text-slate-500">Member note</dt>
                  <dd>{selected.member_note}</dd>
                </div>
              ) : null}
              {selected.status === 'rejected' ? (
                <div className="col-span-2">
                  <dt className="text-slate-500">Rejection reason</dt>
                  <dd>{selected.rejection_reason}</dd>
                </div>
              ) : null}
              {selected.status !== 'pending_verification' ? (
                <div className="col-span-2">
                  <dt className="text-slate-500">Reviewed</dt>
                  <dd>
                    {formatDateTime(selected.reviewed_at)} by {selected.reviewer?.full_name || 'staff'}
                    {receiptNumber(selected) ? ` · Receipt ${receiptNumber(selected)}` : ''}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              {proofUrl ? (
                <a href={proofUrl} target="_blank" rel="noreferrer">
                  <img
                    src={proofUrl}
                    alt="Payment screenshot submitted by the member"
                    className="mx-auto max-h-[28rem] w-auto object-contain"
                  />
                </a>
              ) : proofError ? (
                <p className="p-6 text-center text-sm text-rose-700">{proofError}</p>
              ) : (
                <div className="p-6">
                  <Spinner label="Loading screenshot" />
                </div>
              )}
            </div>
            <p className="text-xs text-slate-500">
              The screenshot link expires after 5 minutes. Click the image to open it full size.
            </p>

            {isPending && rejecting ? (
              <div>
                <Label htmlFor="rejectReason">Reason for rejection</Label>
                <Textarea
                  id="rejectReason"
                  rows={3}
                  value={reason}
                  maxLength={500}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="For example: Transaction ID not found in JazzCash statement"
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
