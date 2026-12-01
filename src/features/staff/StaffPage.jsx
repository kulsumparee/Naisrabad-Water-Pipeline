import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function StaffPage() {
  return (
    <PlaceholderPage
      title="Staff accounts"
      description="Super Admin will create staff users, assign fixed roles and activate or deactivate accounts."
      moduleName="staff management"
      actions={
        <Button disabled>Create staff account</Button>
      }
      plannedWork={[
        'Create Committee and Cashier accounts with temporary passwords.',
        'Assign one of the four fixed roles. Users cannot change their own role.',
        'Protect the last active Super Admin account.',
        'Require a password change on first login.',
        'Activate and deactivate accounts without deleting history.',
      ]}
      sampleColumns={[
        { key: 'name', label: 'Full name' },
        { key: 'email', label: 'Email' },
        { key: 'role', label: 'Role' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
