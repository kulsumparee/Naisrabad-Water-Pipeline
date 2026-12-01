import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function SchedulesPage() {
  return (
    <PlaceholderPage
      title="Water schedules"
      description="Manage distribution days and timings by village area, and publish interruption notices."
      moduleName="water distribution"
      actions={<Button disabled>Create schedule</Button>}
      plannedWork={[
        'Set distribution days and timings per village area.',
        'Publish water supply interruption notices.',
        'Give members a read-only view of their area schedule.',
      ]}
      sampleColumns={[
        { key: 'area', label: 'Village area' },
        { key: 'day', label: 'Day' },
        { key: 'timing', label: 'Timing' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
