import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Card, CardHeader } from '../../components/ui/Card'
import { BillingPolicyForm } from '../billing/BillingPolicyForm'

const checks = [
  'Public registration stays disabled in Supabase Auth.',
  'The service-role key is only on Edge Functions, never in the website.',
  'Redirect URLs include this site’s /reset-password page.',
  'Point-in-time or daily backups are enabled on the Supabase project.',
  'Leaked-password protection is enabled on Auth (Supabase Pro plan).',
  'The Super Admin password is a unique password, not the first temporary one.',
]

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
      <Card className="mt-4">
        <CardHeader title="Receipt numbering" description="Fixed format for this system." />
        <p className="text-sm text-slate-700">
          Each collection or advance issues a receipt number such as <strong>R-2026-000001</strong>.
          The counter restarts each calendar year. Currency is PKR.
        </p>
      </Card>
      <Card className="mt-4">
        <CardHeader
          title="Go-live checklist"
          description="These are production settings, not billing amounts. Confirm them in the Supabase dashboard."
        />
        <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
          {checks.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>
    </div>
  )
}