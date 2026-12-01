import { useEffect, useState } from 'react'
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
import { Badge } from '../../components/ui/Badge'
import { Card, CardHeader } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { supabase } from '../../lib/supabase'
import {
  CONNECTION_STATUS_LABELS,
  CONNECTION_STATUS_TONES,
} from '../../utils/constants'

export function DashboardPage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [stats, setStats] = useState({
    members: 0,
    activeConnections: 0,
    pending: 0,
  })
  const [recent, setRecent] = useState([])

  useEffect(() => {
    let mounted = true

    async function load() {
      const [members, active, pending, connections] = await Promise.all([
        supabase.from('members').select('id', { count: 'exact', head: true }),
        supabase
          .from('connections')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'active'),
        supabase
          .from('connections')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'applied'),
        supabase
          .from('connections')
          .select('id, connection_code, status, created_at, members(full_name, member_code), areas(name)')
          .order('created_at', { ascending: false })
          .limit(5),
      ])

      if (!mounted) return

      const firstError =
        members.error || active.error || pending.error || connections.error
      if (firstError) {
        setError(firstError.message)
      } else {
        setStats({
          members: members.count || 0,
          activeConnections: active.count || 0,
          pending: pending.count || 0,
        })
        setRecent(connections.data || [])
      }
      setLoading(false)
    }

    load()
    return () => {
      mounted = false
    }
  }, [])

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Member and connection totals for the Nasirabad water pipeline. Billing collections stay empty until committee policy is configured in a later phase."
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      {loading ? <Spinner label="Loading dashboard" className="mb-6" /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Registered members"
          value={loading ? '—' : String(stats.members)}
          hint="Household records"
          icon={UserRound}
        />
        <StatCard
          label="Active connections"
          value={loading ? '—' : String(stats.activeConnections)}
          hint="Approved and in service"
          icon={Droplets}
        />
        <StatCard
          label="Pending applications"
          value={loading ? '—' : String(stats.pending)}
          hint="Awaiting committee review"
          icon={AlertCircle}
        />
        <StatCard label="Monthly collections" value="—" hint="Waiting for billing policy" icon={Wallet} />
        <StatCard label="Outstanding payments" value="—" hint="Waiting for billing policy" icon={Wallet} />
        <StatCard label="Recent activities" value={loading ? '—' : String(recent.length)} hint="Latest connection records" icon={Activity} />
      </div>

      <div className="mt-6">
        <Card>
          <CardHeader
            title="Recent connection activity"
            description="Latest applications and approved connections. Water schedules remain a later phase."
          />
          <Table
            columns={[
              {
                key: 'connection_code',
                label: 'Connection',
                render: (row) => row.connection_code || 'Application',
              },
              {
                key: 'member',
                label: 'Member',
                render: (row) =>
                  row.members ? `${row.members.full_name} (${row.members.member_code})` : '—',
              },
              {
                key: 'area',
                label: 'Area',
                render: (row) => row.areas?.name || '—',
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <Badge tone={CONNECTION_STATUS_TONES[row.status] || 'neutral'}>
                    {CONNECTION_STATUS_LABELS[row.status]}
                  </Badge>
                ),
              },
            ]}
            rows={recent}
            empty="No connection records yet."
          />
        </Card>
      </div>
    </div>
  )
}
