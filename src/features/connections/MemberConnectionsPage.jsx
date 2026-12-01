import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { supabase } from '../../lib/supabase'
import {
  CONNECTION_CATEGORY_LABELS,
  CONNECTION_STATUS_LABELS,
  CONNECTION_STATUS_TONES,
} from '../../utils/constants'

export function MemberConnectionsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    async function load() {
      const { data, error: loadError } = await supabase
        .from('connections')
        .select(
          'id, connection_code, category, status, areas(name), created_at, connection_status_events(to_status, reason, created_at)',
        )
        .order('created_at', { ascending: false })

      if (!mounted) return
      if (loadError) {
        setError(loadError.message)
        setRows([])
      } else {
        setRows(data || [])
      }
      setLoading(false)
    }

    load()
    return () => {
      mounted = false
    }
  }, [])

  const columns = [
    {
      key: 'connection_code',
      label: 'Connection code',
      render: (row) => row.connection_code || 'Pending',
    },
    {
      key: 'category',
      label: 'Category',
      render: (row) => CONNECTION_CATEGORY_LABELS[row.category],
    },
    {
      key: 'area',
      label: 'Village area',
      render: (row) => row.areas?.name || 'Not assigned yet',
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
    {
      key: 'note',
      label: 'Latest note',
      render: (row) => {
        const events = Array.isArray(row.connection_status_events)
          ? [...row.connection_status_events].sort(
              (left, right) => new Date(right.created_at) - new Date(left.created_at),
            )
          : []
        return events[0]?.reason || '—'
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Your connections"
        description="These are the water connections registered to your household. You cannot see other members’ records."
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card>
        {loading ? (
          <Spinner label="Loading your connections" />
        ) : (
          <Table
            columns={columns}
            rows={rows}
            empty="No connections are registered to your account yet. The water committee records applications on your behalf."
          />
        )}
      </Card>
    </div>
  )
}
