import { PlaceholderPage } from '../../components/common/PlaceholderPage'
import { Button } from '../../components/ui/Button'

export function PaymentsPage() {
  return (
    <PlaceholderPage
      title="Payments"
      description="Cashiers collect payments, record partial and advance amounts, and issue receipts."
      moduleName="payments"
      actions={<Button disabled>Record payment</Button>}
      plannedWork={[
        'Record full, partial and advance payments.',
        'Issue receipts with yearly numbering: R-YYYY-000001.',
        'Show cashiers only the member fields needed for collection.',
        'Keep a complete payment history per member and connection.',
      ]}
      sampleColumns={[
        { key: 'receipt', label: 'Receipt number' },
        { key: 'member', label: 'Member' },
        { key: 'amount', label: 'Amount' },
        { key: 'date', label: 'Collected on' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
