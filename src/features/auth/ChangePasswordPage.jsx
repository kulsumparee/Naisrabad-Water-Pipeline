import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { useAuth } from '../../context/useAuth'
import { homePathForRole } from '../../utils/constants'
import { isStrongPassword, passwordIssues } from '../../utils/validation'

export function ChangePasswordPage() {
  const { changePassword, signOut, profile } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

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
      const nextProfile = await changePassword(password)
      navigate(homePathForRole(nextProfile.role), { replace: true })
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-md">
      <h1 className="text-2xl font-semibold text-brand-950">Set a new password</h1>
      <p className="mt-1 text-sm text-slate-600">
        {profile?.must_change_password
          ? 'You must replace the temporary password before using the system.'
          : 'Choose a new password for your account.'}
      </p>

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
          <p className="mt-1 text-xs text-slate-500">At least 12 characters, with a letter and a number.</p>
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

      <button
        type="button"
        className="mt-6 text-sm font-medium text-brand-700 hover:text-brand-800"
        onClick={async () => {
          await signOut()
          navigate('/login', { replace: true })
        }}
      >
        Sign out
      </button>
    </div>
  )
}
