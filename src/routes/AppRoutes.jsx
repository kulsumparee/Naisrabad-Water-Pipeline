import { Navigate, Route, Routes } from 'react-router-dom'
import { ChangePasswordPage } from '../features/auth/ChangePasswordPage'
import { ForgotPasswordPage } from '../features/auth/ForgotPasswordPage'
import { LoginPage } from '../features/auth/LoginPage'
import { NotFoundPage } from '../features/auth/NotFoundPage'
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage'
import { AnnouncementsPage } from '../features/announcements/AnnouncementsPage'
import { MemberAnnouncementsPage } from '../features/announcements/MemberAnnouncementsPage'
import { AreasPage } from '../features/areas/AreasPage'
import { BillingPage } from '../features/billing/BillingPage'
import { MemberBillsPage } from '../features/billing/MemberBillsPage'
import { ComplaintsPage } from '../features/complaints/ComplaintsPage'
import { MemberComplaintsPage } from '../features/complaints/MemberComplaintsPage'
import { ConnectionsPage } from '../features/connections/ConnectionsPage'
import { MemberConnectionsPage } from '../features/connections/MemberConnectionsPage'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { MemberHomePage } from '../features/dashboard/MemberHomePage'
import { MaintenancePage } from '../features/maintenance/MaintenancePage'
import { MemberHouseholdPage } from '../features/members/MemberHouseholdPage'
import { MembersPage } from '../features/members/MembersPage'
import { MemberNotificationsPage } from '../features/notifications/MemberNotificationsPage'
import { NotificationsPage } from '../features/notifications/NotificationsPage'
import { MemberReceiptsPage } from '../features/payments/MemberReceiptsPage'
import { PaymentsPage } from '../features/payments/PaymentsPage'
import { ReportsPage } from '../features/reports/ReportsPage'
import { MemberSchedulePage } from '../features/schedules/MemberSchedulePage'
import { SchedulesPage } from '../features/schedules/SchedulesPage'
import { AuditLogsPage } from '../features/staff/AuditLogsPage'
import { SettingsPage } from '../features/staff/SettingsPage'
import { StaffPage } from '../features/staff/StaffPage'
import { AdminLayout } from '../layouts/AdminLayout'
import { AuthLayout } from '../layouts/AuthLayout'
import { MemberLayout } from '../layouts/MemberLayout'
import { GuestRoute, ProtectedRoute } from './ProtectedRoute'
import { ROLES } from '../utils/constants'

const STAFF = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER]
const ADMIN_OPS = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE]
const FINANCE = [ROLES.SUPER_ADMIN, ROLES.COMMITTEE, ROLES.CASHIER]

export function AppRoutes() {
  return (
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
  )
}
