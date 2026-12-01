import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, KeyRound, LogOut, UserRound } from 'lucide-react'
import { Button } from '../ui/Button'
import { useAuth } from '../../context/useAuth'
import { ROLE_LABELS, ROLES } from '../../utils/constants'

export function UserMenu({ compact = false }) {
  const { profile, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const name = profile?.full_name || 'Account'
  const role = profile?.role
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="sm"
        className="min-h-11 gap-2 px-2"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">
          {initials}
        </span>
        {compact ? null : (
          <span className="hidden text-left sm:block">
            <span className="block text-sm font-medium text-brand-900">{name}</span>
            <span className="block text-xs text-slate-500">{ROLE_LABELS[role]}</span>
          </span>
        )}
        <ChevronDown className="size-4 text-slate-500" aria-hidden="true" />
      </Button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-slate-200 bg-white p-2 shadow-lg"
        >
          <p className="px-2 py-1.5 text-sm font-medium text-brand-900">{name}</p>
          <p className="px-2 pb-2 text-xs text-slate-500">{ROLE_LABELS[role]}</p>
          {role === ROLES.MEMBER ? (
            <Link
              to="/member/household"
              role="menuitem"
              className="flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-slate-700 hover:bg-slate-50"
              onClick={() => setOpen(false)}
            >
              <UserRound className="size-4" aria-hidden="true" />
              Household
            </Link>
          ) : null}
          <Link
            to="/change-password"
            role="menuitem"
            className="flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-slate-700 hover:bg-slate-50"
            onClick={() => setOpen(false)}
          >
            <KeyRound className="size-4" aria-hidden="true" />
            Change password
          </Link>
          <button
            type="button"
            className="flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-slate-700 hover:bg-slate-50"
            onClick={async () => {
              setOpen(false)
              await signOut()
            }}
          >
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  )
}
