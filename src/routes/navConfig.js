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

export const adminNavGroups = [
  {
    label: 'Overview',
    items: [
      {
        to: '/admin',
        label: 'Dashboard',
        icon: LayoutDashboard,
        end: true,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER],
      },
    ],
  },
  {
    label: 'People and areas',
    items: [
      {
        to: '/admin/staff',
        label: 'Staff accounts',
        icon: Users,
        roles: [ROLES.SUPER_ADMIN],
      },
      {
        to: '/admin/members',
        label: 'Members',
        icon: UserRound,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE],
      },
      {
        to: '/admin/areas',
        label: 'Village areas',
        icon: MapPin,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE],
      },
    ],
  },
  {
    label: 'Operations',
    items: [
      {
        to: '/admin/connections',
        label: 'Connections',
        icon: Droplets,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE],
      },
      {
        to: '/admin/schedules',
        label: 'Water schedules',
        icon: CalendarDays,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE],
      },
      {
        to: '/admin/complaints',
        label: 'Complaints',
        icon: MessageSquareWarning,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE],
      },
      {
        to: '/admin/maintenance',
        label: 'Maintenance',
        icon: Wrench,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE],
      },
    ],
  },
  {
    label: 'Finance',
    items: [
      {
        to: '/admin/billing',
        label: 'Billing',
        icon: FileText,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE],
      },
      {
        to: '/admin/monthly-fees',
        label: 'Monthly fees',
        icon: CalendarCheck,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER],
      },
      {
        to: '/admin/payments',
        label: 'Payments',
        icon: Wallet,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER],
      },
      {
        to: '/admin/reports',
        label: 'Reports',
        icon: BarChart3,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER],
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
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE],
      },
      {
        to: '/admin/notifications',
        label: 'Notifications',
        icon: Bell,
        roles: [ROLES.SUPER_ADMIN, ROLES.COMMITTEE],
      },
    ],
  },
  {
    label: 'System',
    items: [
      {
        to: '/admin/audit',
        label: 'Audit logs',
        icon: ClipboardList,
        roles: [ROLES.SUPER_ADMIN],
      },
      {
        to: '/admin/settings',
        label: 'Settings',
        icon: Settings,
        roles: [ROLES.SUPER_ADMIN],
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
