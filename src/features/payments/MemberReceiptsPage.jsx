import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function MemberReceiptsPage() {
  return (
    <PlaceholderPage
      title="Your receipts"
      description="Payment history and receipts issued to this member, including yearly receipt numbers."
      moduleName="member receipts"
      plannedWork={[
        'List receipts for the signed-in member.',
        'Display receipt numbers in the R-YYYY-000001 format.',
        'Include partial and advance payments once recorded.',
      ]}
      sampleColumns={[
        { key: 'receipt', label: 'Receipt number' },
        { key: 'date', label: 'Date' },
        { key: 'amount', label: 'Amount' },
      ]}
    />
  )
}
