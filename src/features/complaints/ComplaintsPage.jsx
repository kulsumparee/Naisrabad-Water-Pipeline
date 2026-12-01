import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function ComplaintsPage() {
  return (
    <PlaceholderPage
      title="Complaints"
      description="Committee staff track member complaints through investigation, assignment and resolution."
      moduleName="complaints"
      actions={<Button disabled>Log complaint</Button>}
      plannedWork={[
        'Accept complaints submitted by members.',
        'Track status from open to resolved.',
        'Assign staff and record resolution notes.',
      ]}
      sampleColumns={[
        { key: 'ref', label: 'Reference' },
        { key: 'member', label: 'Member' },
        { key: 'subject', label: 'Subject' },
        { key: 'status', label: 'Status' },
        { key: 'assigned', label: 'Assigned to' },
      ]}
    />
  )
}
