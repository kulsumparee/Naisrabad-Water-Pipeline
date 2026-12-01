import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function SettingsPage() {
  return (
    <PlaceholderPage
      title="System settings"
      description="Committee-controlled policies for billing, receipts and service rules will be stored here. No amounts or due-date rules are hardcoded."
      moduleName="system settings"
      plannedWork={[
        'Residential and commercial fee structures remain empty until the committee sets them.',
        'Due dates, late fees and suspension rules stay configurable.',
        'Yearly receipt numbering format: R-YYYY-000001.',
        'Organization contact details and announcement defaults.',
      ]}
    />
  )
}
