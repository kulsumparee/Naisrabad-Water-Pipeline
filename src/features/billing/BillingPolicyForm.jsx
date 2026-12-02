import { useEffect, useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { Textarea } from '../../components/ui/Textarea'
import { supabase } from '../../lib/supabase'
import { MONTHLY_WATER_FEE } from '../../utils/constants'
import { formatPkr } from '../../utils/money'

export function BillingPolicyForm({ onSaved }) {
  const [policy, setPolicy] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [form, setForm] = useState({
    due_day: '',
    late_fee_amount: '0',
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
          due_day: data.due_day ?? '',
          late_fee_amount: data.late_fee_amount ?? '0',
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

  const ready = Boolean(policy && policy.due_day != null)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    const dueDay = Number(form.due_day)
    const lateFee = Number(form.late_fee_amount)
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) {
      setError('Due day must be a day of the month from 1 to 28.')
      return
    }
    if (!Number.isFinite(lateFee) || lateFee < 0) {
      setError('Late fee cannot be negative.')
      return
    }

    setSaving(true)
    try {
      const { data, error: saveError } = await supabase.rpc('save_billing_policy', {
        residential_fee: MONTHLY_WATER_FEE,
        commercial_fee: MONTHLY_WATER_FEE,
        due_day: dueDay,
        late_fee_amount: lateFee,
        late_fee_grace_days: 0,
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
        description="The monthly water fee is PKR 100 for residential and commercial connections. Set the due day and optional late fee. Bills become overdue on the due date."
      />
      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      {message ? <Alert tone="success" className="mb-4">{message}</Alert> : null}
      {!loading && !ready ? (
        <Alert tone="warning" className="mb-4">
          Bills cannot be generated until the due day is saved.
        </Alert>
      ) : null}
      {ready ? (
        <p className="mb-4 text-sm text-slate-600">
          Current policy: monthly fee {formatPkr(MONTHLY_WATER_FEE)} for residential and commercial,
          due on day {policy.due_day}, late fee {formatPkr(policy.late_fee_amount)}. Overdue from the
          due date.
        </p>
      ) : null}
      <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
        <div>
          <p className="mb-1.5 text-sm font-medium text-brand-900">Residential monthly fee</p>
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-brand-950">
            {formatPkr(MONTHLY_WATER_FEE)}
          </p>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-brand-900">Commercial monthly fee</p>
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-brand-950">
            {formatPkr(MONTHLY_WATER_FEE)}
          </p>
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
