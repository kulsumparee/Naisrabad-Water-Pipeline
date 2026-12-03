import { Link } from 'react-router-dom'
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
        title="Settings"
        description="Change the due day here if needed. Everyday fee collection is on Fees, not on this page."
      />
      <Alert tone="info" className="mb-4">
        Changing the due day does not change bills that were already created.
      </Alert>
      <BillingPolicyForm />
      <Card className="mt-4">
        <CardHeader title="Receipt numbers" description="Fixed format for this office." />
        <p className="text-sm text-slate-700">
          Each payment gets a number such as <strong>R-2026-000001</strong>. The counter starts again each year. Money is in PKR.
        </p>
      </Card>
      <Card className="mt-4">
        <CardHeader title="Staff records" />
        <p className="text-sm text-slate-700">
          Who signed in and what they changed is kept in{' '}
          <Link to="/admin/audit" className="font-semibold text-brand-800 hover:underline">
            audit logs
          </Link>
          .
        </p>
      </Card>
      <Card className="mt-4">
        <CardHeader
          title="Go-live checklist"
          description="These are production settings. Confirm them in the Supabase dashboard."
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
