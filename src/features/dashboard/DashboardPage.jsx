import {
  Activity,
  AlertCircle,
  Droplets,
  UserRound,
  Wallet,
} from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { StatCard } from '../../components/common/StatCard'
import { Alert } from '../../components/ui/Alert'
import { Card, CardHeader } from '../../components/ui/Card'
import { Table } from '../../components/ui/Table'

export function DashboardPage() {
  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Operational overview for Nasirabad water pipeline services. Member, billing and distribution totals will appear in later phases."
      />

      <Alert tone="info" title="Phase 1 authentication is active" className="mb-6">
        Sign-in, roles and staff accounts are enforced in the database. Dashboard metrics stay
        empty until member and billing data is added.
      </Alert>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Registered members" value="—" hint="From member records" icon={UserRound} />
        <StatCard label="Active connections" value="—" hint="Approved and in service" icon={Droplets} />
        <StatCard label="Pending applications" value="—" hint="Awaiting committee review" icon={AlertCircle} />
        <StatCard label="Monthly collections" value="—" hint="Current billing period" icon={Wallet} />
        <StatCard label="Outstanding payments" value="—" hint="Unpaid and overdue bills" icon={Wallet} />
        <StatCard label="Recent activities" value="—" hint="Audit trail summary" icon={Activity} />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Water distribution overview"
            description="Schedule coverage by village area will appear here."
          />
          <Table
            columns={[
              { key: 'area', label: 'Village area' },
              { key: 'day', label: 'Distribution day' },
              { key: 'window', label: 'Timing' },
              { key: 'status', label: 'Status' },
            ]}
            rows={[]}
            empty="No distribution schedules loaded yet."
          />
        </Card>
        <Card>
          <CardHeader
            title="Recent activity"
            description="Staff actions will be listed from the audit log."
          />
          <Table
            columns={[
              { key: 'time', label: 'Time' },
              { key: 'actor', label: 'Actor' },
              { key: 'action', label: 'Action' },
            ]}
            rows={[]}
            empty="No activity recorded yet."
          />
        </Card>
      </div>
    </div>
  )
}
