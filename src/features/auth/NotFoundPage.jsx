import { Link } from 'react-router-dom'
import { BrandMark } from '../../components/common/BrandMark'
import { Card } from '../../components/ui/Card'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <Card className="w-full max-w-md text-center">
        <div className="mb-4 flex justify-center">
          <BrandMark />
        </div>
        <h1 className="text-2xl font-semibold text-brand-950">Page not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          The page you requested is not part of this application.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800"
        >
          Return to sign-in
        </Link>
      </Card>
    </div>
  )
}
