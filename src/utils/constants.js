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
