import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function NotificationsPage() {
  return (
    <PlaceholderPage
      title="Notifications"
      description="Member and staff notifications for bills, interruptions, complaint updates and announcements."
      moduleName="notifications"
      plannedWork={[
        'Deliver in-app notifications to members.',
        'Notify staff of pending applications and complaints.',
        'Keep notification history for auditability.',
      ]}
      sampleColumns={[
        { key: 'time', label: 'Time' },
        { key: 'audience', label: 'Audience' },
        { key: 'message', label: 'Message' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
