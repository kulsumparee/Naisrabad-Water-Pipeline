import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function MemberNotificationsPage() {
  return (
    <PlaceholderPage
      title="Notifications"
      description="Bills, interruption notices and complaint updates for the signed-in member."
      moduleName="member notifications"
      plannedWork={[
        'Show unread and recent notifications.',
        'Link to the related bill, schedule or complaint.',
        'Keep other members’ notifications hidden.',
      ]}
      sampleColumns={[
        { key: 'time', label: 'Time' },
        { key: 'message', label: 'Message' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
