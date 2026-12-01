import { Navigate, Route, Routes } from 'react-router-dom'
import { LoginPage } from '../features/auth/LoginPage'
import { NotFoundPage } from '../features/auth/NotFoundPage'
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
import { MembersPage } from '../features/members/MembersPage'
import { MemberNotificationsPage } from '../features/notifications/MemberNotificationsPage'
import { NotificationsPage } from '../features/notifications/NotificationsPage'
import { MemberReceiptsPage } from '../features/payments/MemberReceiptsPage'
import { PaymentsPage } from '../features/payments/PaymentsPage'
import { ReportsPage } from '../features/reports/ReportsPage'
import { MemberSchedulePage } from '../features/schedules/MemberSchedulePage'
import { SchedulesPage } from '../features/schedules/SchedulesPage'
import { SettingsPage } from '../features/staff/SettingsPage'
import { StaffPage } from '../features/staff/StaffPage'
import { AdminLayout } from '../layouts/AdminLayout'
import { AuthLayout } from '../layouts/AuthLayout'
import { MemberLayout } from '../layouts/MemberLayout'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="areas" element={<AreasPage />} />
        <Route path="connections" element={<ConnectionsPage />} />
        <Route path="billing" element={<BillingPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="schedules" element={<SchedulesPage />} />
        <Route path="complaints" element={<ComplaintsPage />} />
        <Route path="maintenance" element={<MaintenancePage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="/member" element={<MemberLayout />}>
        <Route index element={<MemberHomePage />} />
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
