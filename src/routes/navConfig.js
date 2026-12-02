import {
  BarChart3,
  Bell,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Droplets,
  FileText,
  Home,
  LayoutDashboard,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Receipt,
  Settings,
  UserRound,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react'
import { ROLES } from '../utils/constants'

const STAFF = [ROLES.SUPER_ADMIN]
const OPS = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE]
const FINANCE = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER]

export const adminNavGroups = [
  {
    label: 'Overview',
    items: [
      {
        to: '/admin',
        label: 'Dashboard',
        icon: LayoutDashboard,
        end: true,
        roles: FINANCE,
      },
    ],
  },
  {
    label: 'Daily work',
    items: [
      {
        to: '/admin/staff',
        label: 'Staff accounts',
        icon: Users,
        roles: STAFF,
      },
      {
        to: '/admin/areas',
        label: 'Village areas',
        icon: MapPin,
        roles: OPS,
      },
      {
        to: '/admin/members',
        label: 'Members',
        icon: UserRound,
        roles: OPS,
      },
      {
        to: '/admin/connections',
        label: 'Connections',
        icon: Droplets,
        roles: OPS,
      },
      {
        to: '/admin/billing',
        label: 'Billing',
        icon: FileText,
        roles: OPS,
      },
      {
        to: '/admin/payments',
        label: 'Payments',
        icon: Wallet,
        roles: FINANCE,
      },
      {
        to: '/admin/monthly-fees',
        label: 'Fee Management',
        icon: CalendarCheck,
        roles: FINANCE,
      },
    ],
  },
  {
    label: 'Operations',
    items: [
      {
        to: '/admin/schedules',
        label: 'Water schedules',
        icon: CalendarDays,
        roles: OPS,
      },
      {
        to: '/admin/complaints',
        label: 'Complaints',
        icon: MessageSquareWarning,
        roles: OPS,
      },
      {
        to: '/admin/maintenance',
        label: 'Maintenance',
        icon: Wrench,
        roles: OPS,
      },
    ],
  },
  {
    label: 'Communication',
    items: [
      {
        to: '/admin/announcements',
        label: 'Announcements',
        icon: Megaphone,
        roles: OPS,
      },
      {
        to: '/admin/notifications',
        label: 'Notifications',
        icon: Bell,
        roles: OPS,
      },
    ],
  },
  {
    label: 'System',
    items: [
      {
        to: '/admin/reports',
        label: 'Reports',
        icon: BarChart3,
        roles: FINANCE,
      },
      {
        to: '/admin/audit',
        label: 'Audit logs',
        icon: ClipboardList,
        roles: STAFF,
      },
      {
        to: '/admin/settings',
        label: 'Settings',
        icon: Settings,
        roles: STAFF,
      },
    ],
  },
]

export const memberNavItems = [
  { to: '/member', label: 'Home', icon: Home, end: true },
  { to: '/member/household', label: 'Household', icon: UserRound },
  { to: '/member/connections', label: 'Connections', icon: Droplets },
  { to: '/member/bills', label: 'Bills', icon: FileText },
  { to: '/member/receipts', label: 'Receipts', icon: Receipt },
  { to: '/member/schedule', label: 'Schedule', icon: CalendarDays },
  { to: '/member/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/member/notifications', label: 'Notifications', icon: Bell },
  { to: '/member/complaints', label: 'Complaints', icon: MessageSquareWarning },
]

export const memberBottomNavItems = [
  { to: '/member', label: 'Home', icon: Home, end: true },
  { to: '/member/bills', label: 'Bills', icon: FileText },
  { to: '/member/schedule', label: 'Schedule', icon: CalendarDays },
  { to: '/member/notifications', label: 'Alerts', icon: Bell },
]

export function filterNavGroups(groups, role) {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.roles.includes(role)),
    }))
    .filter((group) => group.items.length > 0)
}
