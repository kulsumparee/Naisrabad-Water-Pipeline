import { useEffect, useState } from 'react'
import { CalendarDays, Megaphone, MessageSquareWarning, Receipt, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { supabase } from '../../lib/supabase'
import { WEEKDAY_LABELS } from '../../utils/constants'
import { formatTime, nextDistributionSlot } from '../../utils/datetime'
import { formatPkr, remainingBalance } from '../../utils/money'

const shortcuts = [
  {
    to: '/member/bills',
    title: 'My bills',
    description: 'See what you owe, or send a payment screenshot from your phone.',
    icon: Receipt,
  },
  {
    to: '/member/schedule',
    title: 'Water times',
    description: 'When water comes to your area.',
    icon: CalendarDays,
  },
  {
    to: '/member/complaints',
    title: 'Need help?',
    description: 'Tell the committee if the tap or pipeline has a problem.',
    icon: MessageSquareWarning,
  },
  {
    to: '/member/announcements',
    title: 'Notices',
    description: 'Committee messages and water stoppages.',
    icon: Megaphone,
  },
  {
    to: '/member/household',
    title: 'My household',
    description: 'Your name, phone and village area.',
    icon: UserRound,
  },
]

export function MemberHomePage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [household, setHousehold] = useState(null)
  const [outstanding, setOutstanding] = useState(0)
  const [nextSlot, setNextSlot] = useState(null)

  useEffect(() => {
    let mounted = true

    async function load() {
      const [memberRows, bills, slots] = await Promise.all([
        supabase.from('members').select('member_code, full_name, areas(name)').limit(1).maybeSingle(),
        supabase.from('bills').select('amount_due, late_fee, amount_paid, status').neq('status', 'paid'),
        supabase
          .from('distribution_slots')
          .select('id, weekday, starts_at, ends_at, areas(name)')
          .eq('is_active', true),
      ])

      if (!mounted) return

      const firstError = memberRows.error || bills.error || slots.error
      if (firstError) {
        setError(firstError.message)
      } else {
        setHousehold(memberRows.data)
        setOutstanding((bills.data || []).reduce((sum, row) => sum + remainingBalance(row), 0))
        setNextSlot(nextDistributionSlot(slots.data || []))
      }
      setLoading(false)
    }

    load()
    return () => {
      mounted = false
    }
  }, [])

  const firstName = household?.full_name?.split(' ')[0] || 'there'

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-brand-950">Hello, {firstName}</h1>
        <p className="mt-2 text-base text-slate-600">
          {household?.member_code
            ? `Household ${household.member_code}${household.areas?.name ? ` · ${household.areas.name}` : ''}`
            : 'This page only shows your own water record.'}
        </p>
      </header>

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      {loading ? <Spinner label="Loading your household" className="mb-4" /> : null}

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <Card className="p-4">
          <p className="text-sm text-slate-500">Still to pay</p>
          <p className="mt-1 text-2xl font-semibold text-brand-950">{loading ? '—' : formatPkr(outstanding)}</p>
          <Link to="/member/bills" className="mt-2 inline-block text-sm font-semibold text-brand-800 hover:underline">
            Open my bills
          </Link>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-slate-500">Next water time</p>
          <p className="mt-1 text-2xl font-semibold text-brand-950">
            {loading
              ? '—'
              : nextSlot
                ? `${WEEKDAY_LABELS[nextSlot.weekday]} ${formatTime(nextSlot.starts_at)}`
                : 'Not listed'}
          </p>
          <p className="mt-1 text-sm text-slate-500">{nextSlot?.areas?.name || 'Ask the committee if this is missing.'}</p>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {shortcuts.map((item) => {
          const Icon = item.icon
          return (
            <Link key={item.to} to={item.to} className="block">
              <Card className="h-full min-h-24 transition-colors hover:border-brand-200 hover:bg-brand-50/40">
                <div className="flex items-start gap-3">
                  <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-lg font-semibold text-brand-900">{item.title}</span>
                    <span className="mt-1 block text-sm text-slate-600">{item.description}</span>
                  </span>
                </div>
              </Card>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
