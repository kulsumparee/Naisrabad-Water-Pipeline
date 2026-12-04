import {
  CalendarDays,
  Droplets,
  Home,
  LayoutDashboard,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Receipt,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  Wrench,
} from 'lucide-react'
import { ROLES } from '../utils/constants'

const STAFF = [ROLES.SUPER_ADMIN]
const OPS = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE]
const FINANCE = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER]

export const adminNavGroups = [
  {
    label: 'Start here',
    items: [
      {
        to: '/admin',
        label: 'Home',
        icon: LayoutDashboard,
        end: true,
        roles: FINANCE,
      },
    ],
  },
  {
    label: 'Everyday work',
    items: [
      {
        to: '/admin/members',
        label: 'Members',
        icon: UserRound,
        roles: OPS,
      },
      {
        to: '/admin/connections',
        label: 'Water taps',
        icon: Droplets,
        roles: OPS,
      },
      {
        to: '/admin/monthly-fees',
        label: 'Fee Management',
        icon: Receipt,
        roles: FINANCE,
      },
      {
        to: '/admin/payment-verification',
        label: 'Payment Verification',
        icon: ShieldCheck,
        roles: FINANCE,
        badge: 'pendingSubmissions',
      },
      {
        to: '/admin/complaints',
        label: 'Complaints',
        icon: MessageSquareWarning,
        roles: OPS,
      },
    ],
  },
  {
    label: 'Village',
    items: [
      {
        to: '/admin/areas',
        label: 'Areas',
        icon: MapPin,
        roles: OPS,
      },
      {
        to: '/admin/schedules',
        label: 'Water times',
        icon: CalendarDays,
        roles: OPS,
      },
      {
        to: '/admin/announcements',
        label: 'Notices',
        icon: Megaphone,
        roles: OPS,
      },
      {
        to: '/admin/maintenance',
        label: 'Repairs',
        icon: Wrench,
        roles: OPS,
      },
    ],
  },
  {
    label: 'Office',
    items: [
      {
        to: '/admin/staff',
        label: 'Staff',
        icon: Users,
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
  { to: '/member/bills', label: 'My bills', icon: Receipt },
  { to: '/member/schedule', label: 'Water times', icon: CalendarDays },
  { to: '/member/announcements', label: 'Notices', icon: Megaphone },
  { to: '/member/complaints', label: 'Help', icon: MessageSquareWarning },
]

export const memberBottomNavItems = [
  { to: '/member', label: 'Home', icon: Home, end: true },
  { to: '/member/bills', label: 'Bills', icon: Receipt },
  { to: '/member/schedule', label: 'Water', icon: CalendarDays },
  { to: '/member/complaints', label: 'Help', icon: MessageSquareWarning },
]

export function filterNavGroups(groups, role) {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.roles.includes(role)),
    }))
    .filter((group) => group.items.length > 0)
}
