import { Outlet } from 'react-router-dom'
import { BrandMark } from '../components/common/BrandMark'
import { APP_FULL_NAME, APP_LOCATION } from '../utils/constants'

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-surface text-brand-950">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to main content
      </a>
      <div className="grid min-h-screen lg:grid-cols-2">
        <aside className="relative hidden overflow-hidden bg-brand-900 px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between">
          <BrandMark inverted />
          <div className="max-w-md">
            <p className="text-sm font-medium uppercase tracking-wide text-accent-300">
              Community water service
            </p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight">{APP_FULL_NAME}</h1>
            <p className="mt-4 text-base leading-relaxed text-brand-100">
              Staff and members use this system to manage connections, payments,
              water schedules and service requests for {APP_LOCATION}.
            </p>
          </div>
          <p className="text-sm text-brand-200">Authorized accounts only. Public registration is disabled.</p>
          <div
            className="pointer-events-none absolute -right-16 -bottom-24 size-80 rounded-full bg-accent-500/20"
            aria-hidden="true"
          />
        </aside>
        <div className="flex flex-col">
          <header className="border-b border-slate-200 bg-white px-4 py-4 lg:hidden">
            <BrandMark />
          </header>
          <main id="main-content" className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
