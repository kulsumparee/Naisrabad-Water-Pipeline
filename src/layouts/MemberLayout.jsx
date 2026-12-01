import { NavLink, Outlet } from 'react-router-dom'
import { BrandMark } from '../components/common/BrandMark'
import { PhaseBanner } from '../components/common/PhaseBanner'
import { UserMenu } from '../components/common/UserMenu'
import { usePreview } from '../context/usePreview'
import { memberBottomNavItems, memberNavItems } from '../routes/navConfig'
import { cn } from '../utils/cn'
import { ROLES } from '../utils/constants'

export function MemberLayout() {
  const { profile } = usePreview()

  return (
    <div className="min-h-screen bg-surface pb-20 md:pb-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to main content
      </a>
      <PhaseBanner>
        Phase 0 member portal preview. This is not a signed-in session. Members will
        only see their own records after authentication is connected.
      </PhaseBanner>
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <BrandMark compact />
          <UserMenu name={profile.name} role={ROLES.MEMBER} compact />
        </div>
        <nav
          className="hidden border-t border-slate-100 md:block"
          aria-label="Member navigation"
        >
          <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 py-2">
            {memberNavItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium',
                      isActive
                        ? 'bg-brand-50 text-brand-800'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-brand-900',
                    )
                  }
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              )
            })}
          </div>
        </nav>
      </header>

      <main id="main-content" className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white md:hidden"
        aria-label="Member mobile navigation"
      >
        <div className="grid grid-cols-4">
          {memberBottomNavItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium',
                    isActive ? 'text-brand-800' : 'text-slate-500',
                  )
                }
              >
                <Icon className="size-5" aria-hidden="true" />
                {item.label}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
