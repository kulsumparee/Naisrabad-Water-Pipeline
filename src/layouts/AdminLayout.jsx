import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Bell, Menu, X } from 'lucide-react'
import { BrandMark } from '../components/common/BrandMark'
import { UserMenu } from '../components/common/UserMenu'
import { Button } from '../components/ui/Button'
import { useAuth } from '../context/useAuth'
import { countPendingSubmissions } from '../features/payments/paymentSubmissions'
import { adminNavGroups, filterNavGroups } from '../routes/navConfig'
import { cn } from '../utils/cn'
import { ROLE_LABELS, ROLES } from '../utils/constants'

function NavItem({ item, onNavigate, badge = 0 }) {
  const Icon = item.icon

  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium',
          isActive
            ? 'bg-brand-700 text-white'
            : 'text-brand-100 hover:bg-white/10 hover:text-white',
        )
      }
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="flex-1">{item.label}</span>
      {badge > 0 ? (
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-semibold leading-5 text-white">
          {badge > 99 ? '99+' : badge}
        </span>
      ) : null}
    </NavLink>
  )
}

export function AdminLayout() {
  const { profile } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const location = useLocation()
  const groups = useMemo(() => filterNavGroups(adminNavGroups, profile.role), [profile.role])
  const canVerify = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER].includes(profile.role)

  useEffect(() => {
    if (!canVerify) return undefined
    let mounted = true
    async function loadCount() {
      const result = await countPendingSubmissions()
      if (mounted) setPendingCount(result.count)
    }
    loadCount()
    const onRefresh = () => loadCount()
    window.addEventListener('nasirabad-payment-submissions', onRefresh)
    return () => {
      mounted = false
      window.removeEventListener('nasirabad-payment-submissions', onRefresh)
    }
  }, [canVerify, location.pathname])

  const pageTitle = useMemo(() => {
    const match = groups.flatMap((group) => group.items).find((item) => {
      if (item.end) return location.pathname === item.to
      return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
    })
    return match?.label || 'Workspace'
  }, [groups, location.pathname])

  return (
    <div className="min-h-screen bg-surface print:bg-white">
      <a
        href="#main-content"
        className="sr-only print:hidden focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to main content
      </a>

      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-brand-950/40 print:hidden lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-brand-900 text-white transition-transform print:hidden lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <BrandMark inverted />
          <Button
            variant="ghost"
            size="md"
            className="px-2 text-white hover:bg-white/10 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="size-5" />
          </Button>
        </div>
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Staff navigation">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-brand-200">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <NavItem
                    key={item.to}
                    item={item}
                    badge={item.badge === 'pendingSubmissions' ? pendingCount : 0}
                    onNavigate={() => setMobileOpen(false)}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      <div className="lg:pl-72 print:pl-0">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white print:hidden">
          <div className="flex min-h-16 items-center gap-3 px-4">
            <Button
              variant="ghost"
              size="md"
              className="px-2 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-5" />
            </Button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-brand-950">{pageTitle}</p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Signed in as {ROLE_LABELS[profile.role]}
              </p>
            </div>
            {canVerify ? (
              <Link
                to="/admin/payment-verification"
                className="relative inline-flex size-11 items-center justify-center rounded-lg text-brand-800 hover:bg-brand-50"
                aria-label={
                  pendingCount
                    ? `${pendingCount} payment screenshots waiting`
                    : 'Payment verification'
                }
              >
                <Bell className="size-5" aria-hidden="true" />
                {pendingCount > 0 ? (
                  <span className="absolute right-1.5 top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold leading-4 text-white">
                    {pendingCount > 99 ? '99+' : pendingCount}
                  </span>
                ) : null}
              </Link>
            ) : null}
            <UserMenu />
          </div>
        </header>
        <main id="main-content" className="px-4 py-6 sm:px-6 lg:px-8 print:p-0">
          {profile.role === ROLES.CASHIER ? (
            <p className="mb-4 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 print:hidden">
              You can collect fees here. Member ID cards (CNIC) stay hidden.
            </p>
          ) : null}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
