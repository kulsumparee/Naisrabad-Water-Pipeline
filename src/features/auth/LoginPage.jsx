import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { APP_FULL_NAME } from '../../utils/constants'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)

  function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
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
          />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <Label htmlFor="password" className="mb-0">
              Password
            </Label>
            <span className="text-sm text-slate-400">Password reset in Phase 1</span>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        <Button type="submit" size="lg" className="w-full">
          Sign in
        </Button>
      </form>

      {submitted ? (
        <Alert tone="warning" title="Authentication is not connected yet" className="mt-4">
          This form is a Phase 0 design. Sign-in, password policies and role redirects
          will be implemented with Supabase in Phase 1. No credentials are stored or checked.
        </Alert>
      ) : (
        <Alert tone="info" className="mt-4">
          Public registration is disabled. Staff accounts are created by Super Admin.
          Member accounts are created by authorized committee staff.
        </Alert>
      )}

      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-brand-900">Phase 0 layout preview</h2>
        <p className="mt-1 text-sm text-slate-600">
          Open the placeholder workspaces to review navigation and responsive layouts.
          These links do not sign anyone in.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Link
            to="/admin"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-brand-900 hover:bg-slate-50"
          >
            Preview staff workspace
          </Link>
          <Link
            to="/member"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-brand-900 hover:bg-slate-50"
          >
            Preview member portal
          </Link>
        </div>
      </div>
    </div>
  )
}
