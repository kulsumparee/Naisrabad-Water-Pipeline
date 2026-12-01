import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function AreasPage() {
  return (
    <PlaceholderPage
      title="Village areas"
      description="Create and maintain village areas used for connections and water distribution schedules."
      moduleName="area management"
      actions={<Button disabled>Create area</Button>}
      plannedWork={[
        'Create and edit area names and descriptions.',
        'Mark areas as active or inactive.',
        'Assign connections to an area during application approval.',
        'Use areas to group water distribution schedules.',
      ]}
      sampleColumns={[
        { key: 'name', label: 'Area name' },
        { key: 'description', label: 'Description' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
