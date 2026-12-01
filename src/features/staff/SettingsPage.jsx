import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Card, CardHeader } from '../../components/ui/Card'
import { BillingPolicyForm } from '../billing/BillingPolicyForm'

export function SettingsPage() {
  return (
    <div>
      <PageHeader
        title="System settings"
        description="Committee-controlled billing rules live here. Receipts always use R-YYYY-000001. No fee amount is stored until someone saves the policy."
      />
      <Alert tone="info" className="mb-4">
        Changing the fee structure does not rewrite bills that were already issued.
      </Alert>
      <BillingPolicyForm />
      <Card>
        <CardHeader title="Receipt numbering" description="Fixed format for this system." />
        <p className="text-sm text-slate-700">
          Each collection or advance issues a receipt number such as <strong>R-2026-000001</strong>.
          The counter restarts each calendar year. Currency is PKR.
        </p>
      </Card>
    </div>
  )
}
