import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function ConnectionsPage() {
  return (
    <PlaceholderPage
      title="Water connections"
      description="Register connection applications, review them, and maintain residential and commercial connections."
      moduleName="water connections"
      actions={<Button disabled>New application</Button>}
      plannedWork={[
        'Support residential and commercial connection categories.',
        'Register applications and record approval or rejection.',
        'Assign a village area during approval and generate a unique connection code.',
        'Keep connection status history with reasons for each change.',
      ]}
      sampleColumns={[
        { key: 'code', label: 'Connection code' },
        { key: 'member', label: 'Member' },
        { key: 'category', label: 'Category' },
        { key: 'area', label: 'Area' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
