import { useEffect, useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { Textarea } from '../../components/ui/Textarea'
import { supabase } from '../../lib/supabase'
import { formatPkr } from '../../utils/money'

export function BillingPolicyForm({ onSaved }) {
  const [policy, setPolicy] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [form, setForm] = useState({
    residential_fee: '',
    commercial_fee: '',
    due_day: '',
    late_fee_amount: '0',
    late_fee_grace_days: '0',
    notes: '',
  })

  useEffect(() => {
    let mounted = true
    async function load() {
      const { data, error: loadError } = await supabase
        .from('billing_policies')
        .select('*')
        .eq('is_active', true)
        .maybeSingle()
      if (!mounted) return
      if (loadError) setError(loadError.message)
      else if (data) {
        setPolicy(data)
        setForm({
          residential_fee: data.residential_fee ?? '',
          commercial_fee: data.commercial_fee ?? '',
          due_day: data.due_day ?? '',
          late_fee_amount: data.late_fee_amount ?? '0',
          late_fee_grace_days: data.late_fee_grace_days ?? '0',
          notes: data.notes ?? '',
        })
      }
      setLoading(false)
    }
    load()
    return () => {
      mounted = false
    }
  }, [])

  const ready =
    policy &&
    policy.residential_fee != null &&
    policy.commercial_fee != null &&
    policy.due_day != null

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    const residential = Number(form.residential_fee)
    const commercial = Number(form.commercial_fee)
    const dueDay = Number(form.due_day)
    const lateFee = Number(form.late_fee_amount)
    const grace = Number(form.late_fee_grace_days)
    if (!Number.isFinite(residential) || !Number.isFinite(commercial)) {
      setError('Enter residential and commercial monthly fees in PKR.')
      return
    }
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) {
      setError('Due day must be a day of the month from 1 to 28.')
      return
    }
    if (!Number.isFinite(lateFee) || lateFee < 0 || !Number.isInteger(grace) || grace < 0) {
      setError('Late fee and grace days cannot be negative.')
      return
    }

    setSaving(true)
    try {
      const { data, error: saveError } = await supabase.rpc('save_billing_policy', {
        residential_fee: residential,
        commercial_fee: commercial,
        due_day: dueDay,
        late_fee_amount: lateFee,
        late_fee_grace_days: grace,
        notes: form.notes.trim() || null,
      })
      if (saveError) throw saveError
      setPolicy(data)
      setMessage('Billing policy saved. Existing bills keep the amounts they were issued with.')
      onSaved?.(data)
    } catch (saveErr) {
      setError(saveErr.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="mb-4">
      <CardHeader
        title="Fee structure"
        description="Amounts, due day and late fees stay empty until the committee saves them. Nothing is hardcoded."
      />
      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      {message ? <Alert tone="success" className="mb-4">{message}</Alert> : null}
      {!loading && !ready ? (
        <Alert tone="warning" className="mb-4">
          Bills cannot be generated until residential fee, commercial fee and due day are saved.
        </Alert>
      ) : null}
      {ready ? (
        <p className="mb-4 text-sm text-slate-600">
          Current policy: residential {formatPkr(policy.residential_fee)}, commercial{' '}
          {formatPkr(policy.commercial_fee)}, due on day {policy.due_day}, late fee{' '}
          {formatPkr(policy.late_fee_amount)} after {policy.late_fee_grace_days} day
          {policy.late_fee_grace_days === 1 ? '' : 's'}.
        </p>
      ) : null}
      <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
        <div>
          <Label htmlFor="residentialFee">Residential monthly fee (PKR)</Label>
          <Input
            id="residentialFee"
            type="number"
            min="0"
            step="0.01"
            value={form.residential_fee}
            onChange={(event) => setForm((current) => ({ ...current, residential_fee: event.target.value }))}
            placeholder="Enter amount"
            required
          />
        </div>
        <div>
          <Label htmlFor="commercialFee">Commercial monthly fee (PKR)</Label>
          <Input
            id="commercialFee"
            type="number"
            min="0"
            step="0.01"
            value={form.commercial_fee}
            onChange={(event) => setForm((current) => ({ ...current, commercial_fee: event.target.value }))}
            placeholder="Enter amount"
            required
          />
        </div>
        <div>
          <Label htmlFor="dueDay">Due day of month</Label>
          <Input
            id="dueDay"
            type="number"
            min="1"
            max="28"
            value={form.due_day}
            onChange={(event) => setForm((current) => ({ ...current, due_day: event.target.value }))}
            placeholder="1–28"
            required
          />
        </div>
        <div>
          <Label htmlFor="lateFee">Late fee (PKR)</Label>
          <Input
            id="lateFee"
            type="number"
            min="0"
            step="0.01"
            value={form.late_fee_amount}
            onChange={(event) => setForm((current) => ({ ...current, late_fee_amount: event.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor="graceDays">Grace days before overdue</Label>
          <Input
            id="graceDays"
            type="number"
            min="0"
            value={form.late_fee_grace_days}
            onChange={(event) => setForm((current) => ({ ...current, late_fee_grace_days: event.target.value }))}
          />
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="policyNotes" optional>
            Policy notes
          </Label>
          <Textarea
            id="policyNotes"
            rows={2}
            value={form.notes}
            onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
          />
        </div>
        <div className="md:col-span-2">
          <Button type="submit" disabled={saving || loading}>
            {saving ? 'Saving…' : 'Save billing policy'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
