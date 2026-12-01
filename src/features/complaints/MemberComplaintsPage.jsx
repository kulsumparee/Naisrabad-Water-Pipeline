import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function MemberComplaintsPage() {
  return (
    <PlaceholderPage
      title="Your complaints"
      description="Submit a service complaint and follow its status. Only your own complaints will be visible."
      moduleName="member complaints"
      actions={<Button disabled>Submit complaint</Button>}
      plannedWork={[
        'Allow members to submit a complaint from a mobile-friendly form.',
        'Show status and committee response notes.',
        'Restrict the list to the signed-in member.',
      ]}
      sampleColumns={[
        { key: 'ref', label: 'Reference' },
        { key: 'subject', label: 'Subject' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
