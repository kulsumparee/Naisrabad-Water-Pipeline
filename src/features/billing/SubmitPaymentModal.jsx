import { useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'
import {
  PAYMENT_CHANNELS,
  PAYMENT_CHANNEL_LABELS,
  submitPaymentProof,
} from '../payments/paymentSubmissions'

export function SubmitPaymentModal({ open, bill, memberId, onClose, onSubmitted }) {
  const [channel, setChannel] = useState(PAYMENT_CHANNELS.EASYPAISA)
  const [transactionId, setTransactionId] = useState('')
  const [file, setFile] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const remaining = bill ? remainingBalance(bill) : 0

  async function handleSubmit(event) {
    event.preventDefault()
    if (!bill) return
    setError('')
    setSaving(true)
    const result = await submitPaymentProof({
      year: bill.period_year,
      month: bill.period_month,
      channel,
      transactionId,
      file,
      memberId,
    })
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return
    }
    setTransactionId('')
    setFile(null)
    onSubmitted?.()
  }

  return (
    <Modal
      open={open}
      title="Send payment screenshot"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="submit-payment-form" disabled={saving || !file}>
            {saving ? 'Sending…' : 'Send to office'}
          </Button>
        </>
      }
    >
      <form id="submit-payment-form" className="space-y-4" onSubmit={handleSubmit}>
        {bill ? (
          <p className="text-sm text-slate-600">
            {periodLabel(bill.period_year, bill.period_month)} · {formatPkr(remaining)}. The office will check your
            screenshot, then mark this month paid and issue a receipt.
          </p>
        ) : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div>
          <Label htmlFor="payChannel">How you paid</Label>
          <Select id="payChannel" value={channel} onChange={(event) => setChannel(event.target.value)}>
            {Object.values(PAYMENT_CHANNELS).map((value) => (
              <option key={value} value={value}>
                {PAYMENT_CHANNEL_LABELS[value]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="payTxn">Transaction ID</Label>
          <Input
            id="payTxn"
            value={transactionId}
            onChange={(event) => setTransactionId(event.target.value)}
            placeholder="TXN-8841209"
            required
          />
        </div>
        <div>
          <Label htmlFor="payProof">Payment screenshot</Label>
          <Input
            id="payProof"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
            required
          />
          <p className="mt-1 text-xs text-slate-500">JPG, PNG or WebP, up to 5 MB.</p>
        </div>
      </form>
    </Modal>
  )
}
