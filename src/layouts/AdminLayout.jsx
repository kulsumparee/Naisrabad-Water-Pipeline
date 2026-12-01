import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { BrandMark } from '../components/common/BrandMark'
import { PhaseBanner } from '../components/common/PhaseBanner'
import { UserMenu } from '../components/common/UserMenu'
import { Button } from '../components/ui/Button'
import { Select } from '../components/ui/Select'
import { usePreview } from '../context/usePreview'
import { adminNavGroups, filterNavGroups } from '../routes/navConfig'
import { cn } from '../utils/cn'
import { ROLE_LABELS, ROLES, STAFF_ROLES } from '../utils/constants'

function NavItem({ item, onNavigate }) {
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
      {item.label}
    </NavLink>
  )
}

export function AdminLayout() {
  const { previewRole, setPreviewRole, profile } = usePreview()
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const groups = useMemo(() => filterNavGroups(adminNavGroups, previewRole), [previewRole])

  useEffect(() => {
    const allowed = groups.flatMap((group) => group.items)
    const isAllowed = allowed.some((item) => {
      if (item.end) return location.pathname === item.to
      return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
    })
    if (!isAllowed) {
      navigate('/admin', { replace: true })
    }
  }, [groups, location.pathname, navigate])

  const pageTitle = useMemo(() => {
    const match = groups.flatMap((group) => group.items).find((item) => {
      if (item.end) return location.pathname === item.to
      return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
    })
    return match?.label || 'Workspace'
  }, [groups, location.pathname])

  return (
    <div className="min-h-screen bg-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to main content
      </a>

      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-brand-950/40 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-brand-900 text-white transition-transform lg:translate-x-0',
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
                  <NavItem key={item.to} item={item} onNavigate={() => setMobileOpen(false)} />
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      <div className="lg:pl-72">
        <PhaseBanner>
          Phase 0 layout preview only. This is not a signed-in session. Authentication,
          roles and data access will be enforced in Phase 1.
        </PhaseBanner>
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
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
                Previewing {ROLE_LABELS[previewRole]} navigation
              </p>
            </div>
            <label className="hidden items-center gap-2 text-sm text-slate-600 md:flex">
              <span>Preview role</span>
              <Select
                value={previewRole}
                onChange={(event) => setPreviewRole(event.target.value)}
                className="min-h-10 w-44 py-0 text-sm"
                aria-label="Preview staff role"
              >
                {STAFF_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </Select>
            </label>
            <UserMenu name={profile.name} role={previewRole} />
          </div>
          <div className="border-t border-slate-100 px-4 py-2 md:hidden">
            <label className="block text-xs font-medium text-slate-500" htmlFor="mobile-preview-role">
              Preview role
            </label>
            <Select
              id="mobile-preview-role"
              value={previewRole}
              onChange={(event) => setPreviewRole(event.target.value)}
              className="mt-1 min-h-11 text-sm"
            >
              {STAFF_ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </Select>
          </div>
        </header>
        <main id="main-content" className="px-4 py-6 sm:px-6 lg:px-8">
          {previewRole === ROLES.CASHIER ? (
            <p className="mb-4 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
              Cashier preview: member records will show only the fields needed for
              payment collection. CNIC details stay hidden.
            </p>
          ) : null}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
