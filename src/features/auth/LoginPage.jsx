import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { useAuth } from '../../context/useAuth'
import { APP_FULL_NAME, homePathForRole } from '../../utils/constants'
import { isValidEmail } from '../../utils/validation'

export function LoginPage() {
  const { configured, signIn, authError } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!isValidEmail(email)) {
      setError('Enter a valid email address.')
      return
    }
    if (!password) {
      setError('Enter your password.')
      return
    }

    setSubmitting(true)
    try {
      const profile = await signIn(email, password)
      if (profile.must_change_password) {
        navigate('/change-password', { replace: true })
        return
      }
      navigate(homePathForRole(profile.role), { replace: true })
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-md">
      <div className="mb-6 lg:hidden">
        <h1 className="text-2xl font-semibold text-brand-950">Sign in</h1>
        <p className="mt-1 text-sm text-slate-600">{APP_FULL_NAME}</p>
      </div>
      <div className="hidden lg:block">
        <h1 className="text-2xl font-semibold text-brand-950">Sign in to your account</h1>
        <p className="mt-1 text-sm text-slate-600">
          Use the email and password issued by the water committee.
        </p>
      </div>

      {!configured ? (
        <Alert tone="warning" title="Supabase is not configured" className="mt-6">
          Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the environment, apply the Phase 1
          SQL migration, then sign in. Public registration stays disabled.
        </Alert>
      ) : null}

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            required
            disabled={!configured || submitting}
          />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <Label htmlFor="password" className="mb-0">
              Password
            </Label>
            <Link to="/forgot-password" className="text-sm font-medium text-brand-700 hover:text-brand-800">
              Forgot password
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            disabled={!configured || submitting}
          />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={!configured || submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      {error || authError ? (
        <Alert tone="danger" className="mt-4">
          {error || authError}
        </Alert>
      ) : (
        <Alert tone="info" className="mt-4">
          Public registration is disabled. Staff accounts are created by Super Admin.
          Member accounts are created by authorized committee staff.
        </Alert>
      )}
    </div>
  )
}
