import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function MemberBillsPage() {
  return (
    <PlaceholderPage
      title="Your bills"
      description="Monthly bills for your connections will appear here. Amounts follow committee-configured fees."
      moduleName="member bills"
      plannedWork={[
        'Show paid, unpaid and overdue bills for the signed-in member only.',
        'Use configurable residential and commercial fee structures.',
        'Do not display other households’ billing information.',
      ]}
      sampleColumns={[
        { key: 'period', label: 'Period' },
        { key: 'connection', label: 'Connection' },
        { key: 'status', label: 'Status' },
      ]}
    />
  )
}
