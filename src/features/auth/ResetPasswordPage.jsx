import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { supabase } from '../../lib/supabase'
import { homePathForRole } from '../../utils/constants'
import { isStrongPassword, passwordIssues } from '../../utils/validation'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!supabase) return undefined
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') setReady(true)
    })
    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (sessionData.session) setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!isStrongPassword(password)) {
      setError(passwordIssues(password).join(' '))
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) throw updateError
      await supabase.rpc('complete_password_change')
      const { data: profile } = await supabase.rpc('my_profile')
      navigate(homePathForRole(profile?.role), { replace: true })
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-md">
      <h1 className="text-2xl font-semibold text-brand-950">Choose a new password</h1>
      <p className="mt-1 text-sm text-slate-600">
        This page completes the email reset link issued by the committee system.
      </p>

      {!ready ? (
        <Alert tone="warning" className="mt-6">
          Open the reset link from your email. If the link has expired, request a new one.
        </Alert>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="confirm">Confirm password</Label>
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              required
            />
          </div>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save password'}
          </Button>
        </form>
      )}

      <p className="mt-6 text-sm">
        <Link to="/login" className="font-medium text-brand-700 hover:text-brand-800">
          Return to sign-in
        </Link>
      </p>
    </div>
  )
}
