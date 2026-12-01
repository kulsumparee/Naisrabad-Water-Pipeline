import { Bell, CalendarDays, Droplets, FileText, Megaphone, MessageSquareWarning } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Card } from '../../components/ui/Card'

const shortcuts = [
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
    icon: FileText,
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
    to: '/member/complaints',
    title: 'Complaints',
    description: 'Submit a service complaint and follow its status.',
    icon: MessageSquareWarning,
  },
  {
    to: '/member/announcements',
    title: 'Announcements',
    description: 'Read committee notices and interruption alerts.',
    icon: Megaphone,
  },
  {
    to: '/member/notifications',
    title: 'Notifications',
    description: 'See updates about bills, schedules and complaints.',
    icon: Bell,
  },
]

export function MemberHomePage() {
  return (
    <div>
      <PageHeader
        title="Member portal"
        description="You are signed in. Connections, bills, receipts and schedules will appear here in later phases. Other members’ records stay hidden."
      />
      <Alert tone="info" title="Your account only" className="mb-6">
        This portal is limited to your own information. Bills and schedules will be connected
        when those modules are built.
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
