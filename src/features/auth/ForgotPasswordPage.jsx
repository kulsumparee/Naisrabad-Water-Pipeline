import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { requestPasswordReset } from '../../lib/functions'
import { isSupabaseConfigured } from '../../lib/supabase'
import { isValidEmail } from '../../utils/validation'

export function ForgotPasswordPage() {
  const configured = isSupabaseConfigured()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.')
      return
    }

    setSubmitting(true)
    try {
      const result = await requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/reset-password`,
      })
      setMessage(result.message)
    } catch {
      setMessage('If an active account exists for that email, a reset link will be sent.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-md">
      <h1 className="text-2xl font-semibold text-brand-950">Reset your password</h1>
      <p className="mt-1 text-sm text-slate-600">
        Enter the email on your account. For active accounts, a reset link is sent.
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={!configured || submitting}
            required
          />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={!configured || submitting}>
          {submitting ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>

      {error ? <Alert tone="danger" className="mt-4">{error}</Alert> : null}
      {message ? <Alert tone="success" className="mt-4">{message}</Alert> : null}

      <p className="mt-6 text-sm text-slate-600">
        <Link to="/login" className="font-medium text-brand-700 hover:text-brand-800">
          Return to sign-in
        </Link>
      </p>
    </div>
  )
}
