import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function MemberConnectionsPage() {
  return (
    <PlaceholderPage
      title="Your connections"
      description="Members will see only their own water connections and application status."
      moduleName="member connections"
      plannedWork={[
        'List the signed-in member’s connections.',
        'Show application status and assigned village area.',
        'Prevent access to other members’ records.',
      ]}
      sampleColumns={[
        { key: 'code', label: 'Connection code' },
        { key: 'category', label: 'Category' },
        { key: 'area', label: 'Area' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
