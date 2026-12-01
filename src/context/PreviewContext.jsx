import { useMemo, useState } from 'react'
import { ROLES, ROLE_LABELS } from '../utils/constants'
import { PreviewContext } from './previewContextValue'

const PREVIEW_PROFILES = {
  [ROLES.SUPER_ADMIN]: {
    name: 'Layout preview',
    email: 'preview@local',
    role: ROLES.SUPER_ADMIN,
  },
  [ROLES.COMMITTEE]: {
    name: 'Layout preview',
    email: 'preview@local',
    role: ROLES.COMMITTEE,
  },
  [ROLES.CASHIER]: {
    name: 'Layout preview',
    email: 'preview@local',
    role: ROLES.CASHIER,
  },
  [ROLES.MEMBER]: {
    name: 'Layout preview',
    email: 'preview@local',
    role: ROLES.MEMBER,
  },
}

export function PreviewProvider({ children }) {
  const [previewRole, setPreviewRole] = useState(ROLES.SUPER_ADMIN)

  const value = useMemo(
    () => ({
      previewRole,
      setPreviewRole,
      profile: PREVIEW_PROFILES[previewRole],
      roleLabel: ROLE_LABELS[previewRole],
      isAuthenticated: false,
    }),
    [previewRole],
  )

  return <PreviewContext.Provider value={value}>{children}</PreviewContext.Provider>
}
