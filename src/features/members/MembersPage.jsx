import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function MembersPage() {
  return (
    <PlaceholderPage
      title="Members"
      description="Register members, generate unique member codes, and manage activation. Search, filters and pagination will be added with the database."
      moduleName="member management"
      actions={<Button disabled>Register member</Button>}
      plannedWork={[
        'Capture full name, optional CNIC, Pakistani mobile number, address and notes.',
        'Generate unique member codes on registration.',
        'Activate and deactivate members.',
        'Search, filter and paginate the member list.',
        'Cashiers will see only payment-relevant fields and never CNIC.',
      ]}
      sampleColumns={[
        { key: 'code', label: 'Member code' },
        { key: 'name', label: 'Full name' },
        { key: 'phone', label: 'Mobile number' },
        { key: 'area', label: 'Area' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
