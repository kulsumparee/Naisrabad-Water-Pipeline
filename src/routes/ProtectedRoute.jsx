import { Navigate, useLocation } from 'react-router-dom'
import { Spinner } from '../components/ui/Spinner'
import { useAuth } from '../context/useAuth'
import { ROLES } from '../utils/constants'

export function ProtectedRoute({ roles, children }) {
  const { configured, loading, isAuthenticated, profile, mustChangePassword } = useAuth()
  const location = useLocation()

  if (!configured) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <Spinner label="Checking session" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />
  }

  if (roles && !roles.includes(profile.role)) {
    const fallback = profile.role === ROLES.MEMBER ? '/member' : '/admin'
    return <Navigate to={fallback} replace />
  }

  return children
}

export function GuestRoute({ children }) {
  const { configured, loading, isAuthenticated, mustChangePassword, homePath } = useAuth()

  if (configured && loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <Spinner label="Checking session" />
      </div>
    )
  }

  if (isAuthenticated && mustChangePassword) {
    return <Navigate to="/change-password" replace />
  }

  if (isAuthenticated) {
    return <Navigate to={homePath} replace />
  }

  return children
}
