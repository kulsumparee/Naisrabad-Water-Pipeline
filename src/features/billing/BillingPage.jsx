import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function BillingPage() {
  return (
    <PlaceholderPage
      title="Billing"
      description="Monthly bills will follow committee-configured fee structures. Amounts, due dates and late fees are not hardcoded."
      moduleName="billing"
      actions={<Button disabled>Generate bills</Button>}
      plannedWork={[
        'Issue monthly bills after fee structures are configured in settings.',
        'Track paid, unpaid and overdue status.',
        'Keep residential and commercial rates separate and configurable.',
        'Wait for committee policy decisions before applying any billing rule.',
      ]}
      sampleColumns={[
        { key: 'period', label: 'Billing period' },
        { key: 'member', label: 'Member' },
        { key: 'connection', label: 'Connection' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
