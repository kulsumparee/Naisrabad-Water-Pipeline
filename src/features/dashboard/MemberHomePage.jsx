import { useEffect, useState } from 'react'
import { Bell, CalendarDays, Droplets, FileText, Megaphone, MessageSquareWarning, Receipt, UserRound, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { StatCard } from '../../components/common/StatCard'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Card, CardHeader } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { supabase } from '../../lib/supabase'
import { WEEKDAY_LABELS } from '../../utils/constants'
import { formatDateTime, formatTime, nextDistributionSlot } from '../../utils/datetime'
import { formatPkr, remainingBalance } from '../../utils/money'

const shortcuts = [
  {
    to: '/member/household',
    title: 'Household',
    description: 'Your member code, village area and contact details.',
    icon: UserRound,
  },
  {
    to: '/member/bills',
    title: 'Bills',
    description: 'View current and past monthly bills.',
    icon: FileText,
  },
  {
    to: '/member/receipts',
    title: 'Receipts',
    description: 'Open payment receipts after collection is recorded.',
    icon: Receipt,
  },
  {
    to: '/member/schedule',
    title: 'Water schedule',
    description: 'See distribution days and interruption notices.',
    icon: CalendarDays,
  },
  {
    to: '/member/connections',
    title: 'Connections',
    description: 'Review your household or commercial connections.',
    icon: Droplets,
  },
  {
    to: '/member/announcements',
    title: 'Announcements',
    description: 'Read committee notices and interruption alerts.',
    icon: Megaphone,
  },
  {
    to: '/member/complaints',
    title: 'Complaints',
    description: 'Submit a service complaint and follow its status.',
    icon: MessageSquareWarning,
  },
  {
    to: '/member/notifications',
    title: 'Notifications',
    description: 'See updates about bills, receipts, schedules and connections.',
    icon: Bell,
  },
]

export function MemberHomePage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [household, setHousehold] = useState(null)
  const [outstanding, setOutstanding] = useState(0)
  const [unread, setUnread] = useState(0)
  const [nextSlot, setNextSlot] = useState(null)
  const [latestNotice, setLatestNotice] = useState(null)

  useEffect(() => {
    let mounted = true

    async function load() {
      const [memberRows, bills, notices, slots, announcements] = await Promise.all([
        supabase.from('members').select('member_code, full_name, areas(name)').limit(1).maybeSingle(),
        supabase.from('bills').select('amount_due, late_fee, amount_paid, status').neq('status', 'paid'),
        supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
        supabase
          .from('distribution_slots')
          .select('id, weekday, starts_at, ends_at, areas(name)')
          .eq('is_active', true),
        supabase
          .from('announcements')
          .select('id, title, type, published_at')
          .eq('is_published', true)
          .order('published_at', { ascending: false })
          .limit(1),
      ])

      if (!mounted) return

      const firstError =
        memberRows.error || bills.error || notices.error || slots.error || announcements.error
      if (firstError) {
        setError(firstError.message)
      } else {
        setHousehold(memberRows.data)
        setOutstanding((bills.data || []).reduce((sum, row) => sum + remainingBalance(row), 0))
        setUnread(notices.count || 0)
        setNextSlot(nextDistributionSlot(slots.data || []))
        setLatestNotice((announcements.data || [])[0] || null)
      }
      setLoading(false)
    }

    load()
    return () => {
      mounted = false
    }
  }, [])

  return (
    <div>
      <PageHeader
        title={household?.full_name ? `Welcome, ${household.full_name}` : 'Member portal'}
        description={
          household?.member_code
            ? `Household ${household.member_code}${household.areas?.name ? ` · ${household.areas.name}` : ''}. Only your own records are shown.`
            : 'You are signed in. Open household, bills, receipts, schedule and complaints for your account.'
        }
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      {loading ? <Spinner label="Loading your household summary" className="mb-4" /> : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Outstanding"
          value={loading ? '—' : formatPkr(outstanding)}
          hint="Unpaid, partial and overdue bills"
          icon={Wallet}
        />
        <StatCard
          label="Unread notices"
          value={loading ? '—' : String(unread)}
          hint="Bills, receipts, interruptions and connection updates"
          icon={Bell}
        />
        <StatCard
          label="Next water time"
          value={
            loading
              ? '—'
              : nextSlot
                ? `${WEEKDAY_LABELS[nextSlot.weekday]} ${formatTime(nextSlot.starts_at)}`
                : 'None listed'
          }
          hint={nextSlot?.areas?.name || 'Published for your village area'}
          icon={CalendarDays}
        />
        <StatCard
          label="Member code"
          value={loading ? '—' : household?.member_code || '—'}
          hint={household?.areas?.name || 'Ask the committee to assign an area'}
          icon={UserRound}
        />
      </div>

      {latestNotice ? (
        <Card className="mb-6">
          <CardHeader title="Latest announcement" />
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={latestNotice.type === 'interruption' ? 'warning' : 'brand'}>
              {latestNotice.type === 'interruption' ? 'Water interruption' : 'Committee notice'}
            </Badge>
            <span className="text-sm text-slate-500">{formatDateTime(latestNotice.published_at)}</span>
          </div>
          <p className="mt-2 font-medium text-brand-900">{latestNotice.title}</p>
          <Link to="/member/announcements" className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline">
            Read announcements
          </Link>
        </Card>
      ) : null}

      <Alert tone="info" title="Your account only" className="mb-6">
        This portal is limited to your own information. Other members’ records stay hidden. CNIC numbers are never shown here.
      </Alert>

      <div className="grid gap-3 sm:grid-cols-2">
        {shortcuts.map((item) => {
          const Icon = item.icon
          return (
            <Link key={item.to} to={item.to} className="block">
              <Card className="h-full transition-colors hover:border-brand-200 hover:bg-brand-50/40">
                <div className="flex items-start gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-semibold text-brand-900">{item.title}</span>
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
