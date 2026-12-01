/**
 * Route guard — reserved for Phase 1.
 *
 * Phase 0 does not implement authentication. Do not treat layout preview
 * routes as authorized access. When Phase 1 is approved, this component will:
 * - require a Supabase session
 * - redirect by role
 * - block deactivated accounts
 * - force a password change on first login
 */

export function ProtectedRoute({ children }) {
  return children
}
