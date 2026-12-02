import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Spinner } from '../components/ui/Spinner'
import { ChangePasswordPage } from '../features/auth/ChangePasswordPage'
import { ForgotPasswordPage } from '../features/auth/ForgotPasswordPage'
import { LoginPage } from '../features/auth/LoginPage'
import { NotFoundPage } from '../features/auth/NotFoundPage'
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage'
import { AdminLayout } from '../layouts/AdminLayout'
import { AuthLayout } from '../layouts/AuthLayout'
import { MemberLayout } from '../layouts/MemberLayout'
import { ROLES } from '../utils/constants'
import { GuestRoute, ProtectedRoute } from './ProtectedRoute'

const AnnouncementsPage = lazy(() =>
  import('../features/announcements/AnnouncementsPage').then((m) => ({ default: m.AnnouncementsPage })),
)
const MemberAnnouncementsPage = lazy(() =>
  import('../features/announcements/MemberAnnouncementsPage').then((m) => ({
    default: m.MemberAnnouncementsPage,
  })),
)
const AreasPage = lazy(() =>
  import('../features/areas/AreasPage').then((m) => ({ default: m.AreasPage })),
)
const BillingPage = lazy(() =>
  import('../features/billing/BillingPage').then((m) => ({ default: m.BillingPage })),
)
const MonthlyFeesPage = lazy(() =>
  import('../features/billing/MonthlyFeesPage').then((m) => ({ default: m.MonthlyFeesPage })),
)
const MemberBillsPage = lazy(() =>
  import('../features/billing/MemberBillsPage').then((m) => ({ default: m.MemberBillsPage })),
)
const ComplaintsPage = lazy(() =>
  import('../features/complaints/ComplaintsPage').then((m) => ({ default: m.ComplaintsPage })),
)
const MemberComplaintsPage = lazy(() =>
  import('../features/complaints/MemberComplaintsPage').then((m) => ({ default: m.MemberComplaintsPage })),
)
const ConnectionsPage = lazy(() =>
  import('../features/connections/ConnectionsPage').then((m) => ({ default: m.ConnectionsPage })),
)
const MemberConnectionsPage = lazy(() =>
  import('../features/connections/MemberConnectionsPage').then((m) => ({
    default: m.MemberConnectionsPage,
  })),
)
const DashboardPage = lazy(() =>
  import('../features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const MemberHomePage = lazy(() =>
  import('../features/dashboard/MemberHomePage').then((m) => ({ default: m.MemberHomePage })),
)
const MaintenancePage = lazy(() =>
  import('../features/maintenance/MaintenancePage').then((m) => ({ default: m.MaintenancePage })),
)
const MemberHouseholdPage = lazy(() =>
  import('../features/members/MemberHouseholdPage').then((m) => ({ default: m.MemberHouseholdPage })),
)
const MembersPage = lazy(() =>
  import('../features/members/MembersPage').then((m) => ({ default: m.MembersPage })),
)
const MemberNotificationsPage = lazy(() =>
  import('../features/notifications/MemberNotificationsPage').then((m) => ({
    default: m.MemberNotificationsPage,
  })),
)
const NotificationsPage = lazy(() =>
  import('../features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })),
)
const MemberReceiptsPage = lazy(() =>
  import('../features/payments/MemberReceiptsPage').then((m) => ({ default: m.MemberReceiptsPage })),
)
const PaymentsPage = lazy(() =>
  import('../features/payments/PaymentsPage').then((m) => ({ default: m.PaymentsPage })),
)
const ReportsPage = lazy(() =>
  import('../features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })),
)
const MemberSchedulePage = lazy(() =>
  import('../features/schedules/MemberSchedulePage').then((m) => ({ default: m.MemberSchedulePage })),
)
const SchedulesPage = lazy(() =>
  import('../features/schedules/SchedulesPage').then((m) => ({ default: m.SchedulesPage })),
)
const AuditLogsPage = lazy(() =>
  import('../features/staff/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
)
const SettingsPage = lazy(() =>
  import('../features/staff/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
const StaffPage = lazy(() =>
  import('../features/staff/StaffPage').then((m) => ({ default: m.StaffPage })),
)

const STAFF = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER]
const ADMIN_OPS = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE]
const FINANCE = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER]

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6">
      <Spinner label="Loading page" />
    </div>
  )
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route element={<AuthLayout />}>
          <Route
            path="/login"
            element={
              <GuestRoute>
                <LoginPage />
              </GuestRoute>
            }
          />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/change-password"
            element={
              <ProtectedRoute>
                <ChangePasswordPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={STAFF}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route
            path="staff"
            element={
              <ProtectedRoute roles={[ROLES.SUPER_ADMIN]}>
                <StaffPage />
              </ProtectedRoute>
            }
          />
          <Route path="members" element={<ProtectedRoute roles={ADMIN_OPS}><MembersPage /></ProtectedRoute>} />
          <Route path="areas" element={<ProtectedRoute roles={ADMIN_OPS}><AreasPage /></ProtectedRoute>} />
          <Route path="connections" element={<ProtectedRoute roles={ADMIN_OPS}><ConnectionsPage /></ProtectedRoute>} />
          <Route path="billing" element={<ProtectedRoute roles={ADMIN_OPS}><BillingPage /></ProtectedRoute>} />
          <Route path="monthly-fees" element={<ProtectedRoute roles={FINANCE}><MonthlyFeesPage /></ProtectedRoute>} />
          <Route path="payments" element={<ProtectedRoute roles={FINANCE}><PaymentsPage /></ProtectedRoute>} />
          <Route path="schedules" element={<ProtectedRoute roles={ADMIN_OPS}><SchedulesPage /></ProtectedRoute>} />
          <Route path="complaints" element={<ProtectedRoute roles={ADMIN_OPS}><ComplaintsPage /></ProtectedRoute>} />
          <Route path="maintenance" element={<ProtectedRoute roles={ADMIN_OPS}><MaintenancePage /></ProtectedRoute>} />
          <Route path="announcements" element={<ProtectedRoute roles={ADMIN_OPS}><AnnouncementsPage /></ProtectedRoute>} />
          <Route path="notifications" element={<ProtectedRoute roles={ADMIN_OPS}><NotificationsPage /></ProtectedRoute>} />
          <Route path="reports" element={<ProtectedRoute roles={FINANCE}><ReportsPage /></ProtectedRoute>} />
          <Route
            path="audit"
            element={
              <ProtectedRoute roles={[ROLES.SUPER_ADMIN]}>
                <AuditLogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="settings"
            element={
              <ProtectedRoute roles={[ROLES.SUPER_ADMIN]}>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route
          path="/member"
          element={
            <ProtectedRoute roles={[ROLES.MEMBER]}>
              <MemberLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<MemberHomePage />} />
          <Route path="household" element={<MemberHouseholdPage />} />
          <Route path="connections" element={<MemberConnectionsPage />} />
          <Route path="bills" element={<MemberBillsPage />} />
          <Route path="receipts" element={<MemberReceiptsPage />} />
          <Route path="schedule" element={<MemberSchedulePage />} />
          <Route path="announcements" element={<MemberAnnouncementsPage />} />
          <Route path="complaints" element={<MemberComplaintsPage />} />
          <Route path="notifications" element={<MemberNotificationsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
