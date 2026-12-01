import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { supabase } from '../../lib/supabase'
import { NOTIFICATION_KIND_LABELS } from '../../utils/constants'
import { formatDateTime } from '../../utils/datetime'

export function NotificationsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    async function load() {
      const { data, error: loadError } = await supabase
        .from('notifications')
        .select('id, title, kind, read_at, created_at, user_id, profiles(full_name, email)')
        .order('created_at', { ascending: false })
        .limit(100)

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

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="In-app notices created when announcements are published, bills or receipts are issued, or a connection status changes. Members only see their own rows."
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card>
        {loading ? (
          <Spinner label="Loading notifications" />
        ) : (
          <Table
            columns={[
              {
                key: 'created_at',
                label: 'Time',
                render: (row) => formatDateTime(row.created_at),
              },
              {
                key: 'member',
                label: 'Member',
                render: (row) => row.profiles?.full_name || row.profiles?.email || '—',
              },
              { key: 'title', label: 'Message' },
              {
                key: 'kind',
                label: 'Type',
                render: (row) => NOTIFICATION_KIND_LABELS[row.kind] || row.kind,
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <Badge tone={row.read_at ? 'neutral' : 'accent'}>
                    {row.read_at ? 'Read' : 'Unread'}
                  </Badge>
                ),
              },
            ]}
            rows={rows}
            empty="No notifications have been sent yet. Publish an announcement to notify members."
          />
        )}
      </Card>
    </div>
  )
}
