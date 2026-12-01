import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function ReportsPage() {
  return (
    <PlaceholderPage
      title="Reports"
      description="Member, connection, collection and outstanding payment reports, with monthly and yearly summaries."
      moduleName="reports"
      plannedWork={[
        'Member and connection reports for Super Admin and Committee.',
        'Collection and outstanding payment reports for cashiers and committee.',
        'Monthly and yearly summaries once billing data exists.',
        'Cashiers will not see CNIC fields in any report export.',
      ]}
      sampleColumns={[
        { key: 'report', label: 'Report' },
        { key: 'period', label: 'Period' },
        { key: 'scope', label: 'Scope' },
      ]}
    />
  )
}
