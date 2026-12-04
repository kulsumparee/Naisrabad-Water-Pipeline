import { useCallback, useEffect, useMemo, useState } from 'react'
import { Ban, CircleCheck } from 'lucide-react'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Label } from '../../components/ui/Label'
import { Modal } from '../../components/ui/Modal'
import { Spinner } from '../../components/ui/Spinner'
import { Textarea } from '../../components/ui/Textarea'
import { CONNECTION_CATEGORY_LABELS } from '../../utils/constants'
import { formatPkr, periodLabel } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { cn } from '../../utils/cn'
import {
  PAYMENT_CHANNEL_LABELS,
  loadPendingSubmissions,
  reviewPaymentSubmission,
  signedProofUrl,
} from './paymentSubmissions'

function submittedLabel(value) {
  if (!value) return '—'
  return `Submitted ${new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })}`
}

function categoryLabel(row) {
  const category = row.bills?.category || row.bills?.connections?.category
  return CONNECTION_CATEGORY_LABELS[category] || 'Residential'
}

export function PaymentVerificationPage() {
  const [rows, setRows] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [proofUrl, setProofUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  const load = useCallback(async () => {
    setError('')
    const result = await loadPendingSubmissions()
    if (result.error) setError(result.error)
    setRows(result.rows)
    setSelectedId((current) => {
      if (current && result.rows.some((row) => row.id === current)) return current
      return result.rows[0]?.id || null
    })
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const selected = useMemo(
    () => rows.find((row) => row.id === selectedId) || null,
    [rows, selectedId],
  )

  useEffect(() => {
    let mounted = true
    if (!selected?.proof_path) {
      setProofUrl('')
      return undefined
    }
    signedProofUrl(selected.proof_path).then((url) => {
      if (mounted) setProofUrl(url)
    })
    return () => {
      mounted = false
    }
  }, [selected?.id, selected?.proof_path])

  async function approve() {
    if (!selected) return
    setWorking(true)
    setError('')
    setMessage('')
    const result = await reviewPaymentSubmission({ id: selected.id, approve: true })
    setWorking(false)
    if (result.error) {
      setError(result.error)
      return
    }
    const receipt = result.receipts?.[0]?.receipt_number
    setMessage(
      receipt
        ? `Approved. Receipt ${receipt} issued for ${formatPkr(result.total)}.`
        : 'Approved and marked paid.',
    )
    await load()
  }

  async function reject() {
    if (!selected) return
    setWorking(true)
    setError('')
    setMessage('')
    const result = await reviewPaymentSubmission({
      id: selected.id,
      approve: false,
      rejectionReason: rejectReason.trim(),
    })
    setWorking(false)
    if (result.error) {
      setError(result.error)
      return
    }
    setRejectOpen(false)
    setRejectReason('')
    setMessage('Screenshot rejected. The member can send another one.')
    await load()
  }

  const pendingCount = rows.length
  const member = selected?.members

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-brand-950">Pending Payment Submissions</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Inspect uploaded screenshots before marking any monthly fee as Paid.
          </p>
        </div>
        <span className="inline-flex min-h-10 items-center self-start rounded-full border border-amber-200 bg-amber-50 px-3 text-sm font-medium text-amber-800">
          {pendingCount} Pending Verification
        </span>
      </div>

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      {message ? <Alert tone="success" className="mb-4">{message}</Alert> : null}

      {loading ? (
        <Spinner label="Loading payment screenshots" />
      ) : pendingCount === 0 ? (
        <Card className="p-8">
          <p className="text-sm text-slate-600">
            No member has sent a payment screenshot. When a household uploads proof from their phone, it will show
            here with a badge on Payment Verification.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)]">
          <Card className="overflow-hidden p-0">
            <p className="bg-brand-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-brand-800">
              Verification queue
            </p>
            <ul>
              {rows.map((row) => {
                const active = row.id === selectedId
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(row.id)}
                      className={cn(
                        'flex w-full items-start justify-between gap-3 border-t border-slate-100 px-4 py-3 text-left',
                        active ? 'bg-brand-50' : 'bg-white hover:bg-slate-50',
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-brand-950">
                          {row.members?.full_name || 'Member'}
                          {row.members?.member_code ? (
                            <span className="font-normal text-slate-500"> · {row.members.member_code}</span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-600">
                          {periodLabel(row.period_year, row.period_month)} ·{' '}
                          {PAYMENT_CHANNEL_LABELS[row.channel] || row.channel}
                          {row.members?.areas?.name ? ` · ${row.members.areas.name}` : ''}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500">{submittedLabel(row.submitted_at)}</span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-brand-950">
                        {formatPkr(row.amount).replace('.00', '')}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Card>

          {selected ? (
            <Card className="flex flex-col p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-brand-950">
                    {member?.full_name || 'Member'}
                    {member?.member_code ? ` (${member.member_code})` : ''}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {[member?.areas?.name, categoryLabel(selected), member?.phone ? formatPakistanMobile(member.phone) : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <Badge tone="warning">Pending Verification</Badge>
              </div>

              <div className="mb-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-brand-50 px-4 py-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-brand-700">Billing Month</p>
                  <p className="mt-1 text-sm font-semibold text-brand-950">
                    {periodLabel(selected.period_year, selected.period_month)}
                  </p>
                </div>
                <div className="rounded-xl bg-brand-50 px-4 py-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-brand-700">Submitted Amount</p>
                  <p className="mt-1 text-sm font-semibold text-brand-950">{formatPkr(selected.amount)}</p>
                </div>
                <div className="rounded-xl bg-brand-50 px-4 py-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-brand-700">Transaction ID</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-brand-950">{selected.transaction_id}</p>
                </div>
              </div>

              <p className="mb-2 text-sm font-medium text-brand-900">Uploaded Payment Screenshot (Signed URL)</p>
              <div className="flex max-h-[18rem] min-h-48 items-center justify-center overflow-hidden rounded-2xl bg-brand-50 p-4">
                {proofUrl ? (
                  <img
                    src={proofUrl}
                    alt={`Payment screenshot from ${member?.full_name || 'member'}`}
                    className="max-h-[16rem] w-auto max-w-full rounded-xl object-contain shadow-sm"
                  />
                ) : (
                  <p className="text-sm text-slate-500">Loading screenshot…</p>
                )}
              </div>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  variant="outline"
                  className="border-rose-200 text-rose-700 hover:bg-rose-50"
                  disabled={working}
                  onClick={() => setRejectOpen(true)}
                >
                  <Ban className="size-4" aria-hidden="true" />
                  Reject payment
                </Button>
                <Button disabled={working} onClick={approve}>
                  <CircleCheck className="size-4" aria-hidden="true" />
                  {working ? 'Saving…' : 'Approve & issue receipt'}
                </Button>
              </div>
            </Card>
          ) : null}
        </div>
      )}

      <Modal
        open={rejectOpen}
        title="Reject payment"
        onClose={() => setRejectOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={working || rejectReason.trim().length < 3} onClick={reject}>
              Reject payment
            </Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-slate-600">
          The member will see this note and can send another screenshot.
        </p>
        <Label htmlFor="rejectReason">Why was this rejected?</Label>
        <Textarea
          id="rejectReason"
          rows={3}
          value={rejectReason}
          onChange={(event) => setRejectReason(event.target.value)}
          placeholder="Screenshot is unclear, wrong month, or amount does not match."
        />
      </Modal>
    </div>
  )
}
