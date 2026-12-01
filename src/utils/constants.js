export const APP_NAME = 'Nasirabad Water Pipeline'
export const APP_FULL_NAME = 'Nasirabad Water Pipeline Management System'
export const APP_LOCATION = 'Nasirabad, Hunza, Gilgit-Baltistan'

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
