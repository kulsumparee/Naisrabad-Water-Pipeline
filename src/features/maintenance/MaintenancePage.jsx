import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function MaintenancePage() {
  return (
    <PlaceholderPage
      title="Maintenance"
      description="Record pipeline and infrastructure work, assigned staff and completion notes."
      moduleName="maintenance"
      actions={<Button disabled>Add maintenance record</Button>}
      plannedWork={[
        'Log maintenance work against areas or connections.',
        'Assign staff responsible for the work.',
        'Record resolution notes and completion status.',
      ]}
      sampleColumns={[
        { key: 'date', label: 'Date' },
        { key: 'area', label: 'Area' },
        { key: 'work', label: 'Work description' },
        { key: 'staff', label: 'Assigned staff' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
