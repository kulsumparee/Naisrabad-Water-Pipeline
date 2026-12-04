export const APP_NAME = 'Nasirabad Water Pipeline'
export const APP_FULL_NAME = 'Nasirabad Water Pipeline Management System'
export const APP_LOCATION = 'Nasirabad, Hunza, Gilgit-Baltistan'
export const MONTHLY_WATER_FEE = 100

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  COMMITTEE: 'committee',
  CASHIER: 'cashier',
  MEMBER: 'member',
}

export const ROLE_LABELS = {
  [ROLES.SUPER_ADMIN]: 'Super Admin',
  [ROLES.COMMITTEE]: 'Committee',
  [ROLES.CASHIER]: 'Cashier',
  [ROLES.MEMBER]: 'Member',
}

export const STAFF_ROLES = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER]
export const CREATABLE_ROLES = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER, ROLES.MEMBER]

export function homePathForRole(role) {
  return role === ROLES.MEMBER ? '/member' : '/admin'
}

export const CONNECTION_CATEGORIES = {
  RESIDENTIAL: 'residential',
  COMMERCIAL: 'commercial',
}

export const CONNECTION_CATEGORY_LABELS = {
  [CONNECTION_CATEGORIES.RESIDENTIAL]: 'Residential',
  [CONNECTION_CATEGORIES.COMMERCIAL]: 'Commercial',
}

export const CONNECTION_STATUSES = {
  APPLIED: 'applied',
  ACTIVE: 'active',
  REJECTED: 'rejected',
  DISCONNECTED: 'disconnected',
  SUSPENDED: 'suspended',
}

export const CONNECTION_STATUS_LABELS = {
  [CONNECTION_STATUSES.APPLIED]: 'Pending application',
  [CONNECTION_STATUSES.ACTIVE]: 'Active',
  [CONNECTION_STATUSES.REJECTED]: 'Rejected',
  [CONNECTION_STATUSES.DISCONNECTED]: 'Disconnected',
  [CONNECTION_STATUSES.SUSPENDED]: 'Suspended',
}

export const CONNECTION_STATUS_TONES = {
  [CONNECTION_STATUSES.APPLIED]: 'warning',
  [CONNECTION_STATUSES.ACTIVE]: 'success',
  [CONNECTION_STATUSES.REJECTED]: 'danger',
  [CONNECTION_STATUSES.DISCONNECTED]: 'danger',
  [CONNECTION_STATUSES.SUSPENDED]: 'warning',
}

export const PAGE_SIZE = 20

export const BILL_STATUSES = {
  UNPAID: 'unpaid',
  PARTIAL: 'partial',
  PAID: 'paid',
  OVERDUE: 'overdue',
}

export const BILL_STATUS_LABELS = {
  [BILL_STATUSES.UNPAID]: 'Unpaid',
  [BILL_STATUSES.PARTIAL]: 'Partially Paid',
  [BILL_STATUSES.PAID]: 'Paid',
  [BILL_STATUSES.OVERDUE]: 'Overdue',
}

export const FEE_STATUS_LABELS = {
  [BILL_STATUSES.UNPAID]: 'Unpaid',
  [BILL_STATUSES.PARTIAL]: 'Partially Paid',
  [BILL_STATUSES.PAID]: 'Paid',
  [BILL_STATUSES.OVERDUE]: 'Unpaid',
}

export const BILL_STATUS_TONES = {
  [BILL_STATUSES.UNPAID]: 'warning',
  [BILL_STATUSES.PARTIAL]: 'accent',
  [BILL_STATUSES.PAID]: 'success',
  [BILL_STATUSES.OVERDUE]: 'danger',
}

export const PAYMENT_METHODS = {
  CASH: 'cash',
  BANK_TRANSFER: 'bank_transfer',
  OTHER: 'other',
}

export const PAYMENT_METHOD_LABELS = {
  [PAYMENT_METHODS.CASH]: 'Cash',
  [PAYMENT_METHODS.BANK_TRANSFER]: 'Bank transfer',
  [PAYMENT_METHODS.OTHER]: 'Other',
}

export const PAYMENT_KIND_LABELS = {
  collection: 'Bill collection',
  advance: 'Advance',
}

export const WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]

export const WEEKDAY_LABELS = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
}

export const ANNOUNCEMENT_TYPES = {
  GENERAL: 'general',
  INTERRUPTION: 'interruption',
}

export const ANNOUNCEMENT_TYPE_LABELS = {
  [ANNOUNCEMENT_TYPES.GENERAL]: 'Committee notice',
  [ANNOUNCEMENT_TYPES.INTERRUPTION]: 'Water interruption',
}

export const ANNOUNCEMENT_AUDIENCES = {
  ALL: 'all_members',
  AREA: 'area',
}

export const ANNOUNCEMENT_AUDIENCE_LABELS = {
  [ANNOUNCEMENT_AUDIENCES.ALL]: 'All members',
  [ANNOUNCEMENT_AUDIENCES.AREA]: 'One village area',
}

export const NOTIFICATION_KIND_LABELS = {
  general: 'Committee notice',
  interruption: 'Water interruption',
  bill: 'Bill',
  payment: 'Receipt',
  connection: 'Connection',
  complaint: 'Complaint',
  payment_submission: 'Payment proof',
  payment_submitted: 'Payment submitted',
  payment_approved: 'Payment approved',
  payment_rejected: 'Payment rejected',
  fee_reminder: 'Fee reminder',
}

export const COMPLAINT_STATUSES = {
  OPEN: 'open',
  INVESTIGATING: 'investigating',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
}

export const COMPLAINT_STATUS_LABELS = {
  [COMPLAINT_STATUSES.OPEN]: 'Open',
  [COMPLAINT_STATUSES.INVESTIGATING]: 'Investigating',
  [COMPLAINT_STATUSES.RESOLVED]: 'Resolved',
  [COMPLAINT_STATUSES.CLOSED]: 'Closed',
}

export const COMPLAINT_STATUS_TONES = {
  [COMPLAINT_STATUSES.OPEN]: 'warning',
  [COMPLAINT_STATUSES.INVESTIGATING]: 'accent',
  [COMPLAINT_STATUSES.RESOLVED]: 'success',
  [COMPLAINT_STATUSES.CLOSED]: 'neutral',
}

export const MAINTENANCE_STATUSES = {
  PLANNED: 'planned',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
}

export const MAINTENANCE_STATUS_LABELS = {
  [MAINTENANCE_STATUSES.PLANNED]: 'Planned',
  [MAINTENANCE_STATUSES.IN_PROGRESS]: 'In progress',
  [MAINTENANCE_STATUSES.COMPLETED]: 'Completed',
  [MAINTENANCE_STATUSES.CANCELLED]: 'Cancelled',
}

export const MAINTENANCE_STATUS_TONES = {
  [MAINTENANCE_STATUSES.PLANNED]: 'warning',
  [MAINTENANCE_STATUSES.IN_PROGRESS]: 'accent',
  [MAINTENANCE_STATUSES.COMPLETED]: 'success',
  [MAINTENANCE_STATUSES.CANCELLED]: 'neutral',
}
