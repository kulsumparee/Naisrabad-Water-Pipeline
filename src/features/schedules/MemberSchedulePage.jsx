import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function MemberSchedulePage() {
  return (
    <PlaceholderPage
      title="Water schedule"
      description="Distribution days, timings and interruption notices for your village area."
      moduleName="member water schedule"
      plannedWork={[
        'Show the schedule for the member’s assigned area.',
        'Display current interruption notices.',
        'Keep the view read-only for members.',
      ]}
      sampleColumns={[
        { key: 'day', label: 'Day' },
        { key: 'timing', label: 'Timing' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
