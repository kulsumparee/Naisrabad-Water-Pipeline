import { Construction } from 'lucide-react'
import { Alert } from '../ui/Alert'
import { Badge } from '../ui/Badge'
import { Card } from '../ui/Card'
import { Table } from '../ui/Table'
import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'

export function PlaceholderPage({
  title,
  description,
  moduleName,
  plannedWork,
  actions,
  sampleColumns,
}) {
  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={actions}
      />

      <Alert tone="info" title="Phase 0 placeholder" className="mb-6">
        This screen establishes layout, navigation and English copy for{' '}
        <strong>{moduleName}</strong>. Data, permissions and business rules will
        be connected in later phases. No sample records are treated as live data.
      </Alert>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-base font-semibold text-brand-900">Planned capabilities</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
            {plannedWork.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-3 text-base font-semibold text-brand-900">Status</h2>
          <div className="flex flex-wrap gap-2">
            <Badge tone="warning">Not connected</Badge>
            <Badge tone="brand">English only</Badge>
            <Badge tone="accent">Layout ready</Badge>
          </div>
          <p className="mt-3 text-sm text-slate-600">
            Billing amounts, due dates and late-fee rules will remain configurable
            and will not be hardcoded.
          </p>
        </Card>
      </div>

      <Card className="mt-4">
        {sampleColumns ? (
          <Table
            columns={sampleColumns}
            rows={[]}
            empty="No records yet. This table will load from the database in a later phase."
          />
        ) : (
          <EmptyState
            icon={Construction}
            title={`${title} is not connected yet`}
            description="The interface is in place so navigation and responsiveness can be reviewed. Live records will appear here after the matching backend phase."
          />
        )}
      </Card>
    </div>
  )
}
