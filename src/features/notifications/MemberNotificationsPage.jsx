import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { supabase } from '../../lib/supabase'
import { NOTIFICATION_KIND_LABELS } from '../../utils/constants'
import { formatDateTime } from '../../utils/datetime'

function refreshUnread() {
  window.dispatchEvent(new Event('nasirabad-notifications'))
}

export function MemberNotificationsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const unreadCount = rows.filter((row) => !row.read_at).length

  const load = useCallback(async () => {
    setError('')
    const { data, error: loadError } = await supabase
      .from('notifications')
      .select('id, title, body, kind, link_path, read_at, created_at')
      .order('created_at', { ascending: false })
      .limit(50)

    if (loadError) {
      setError(loadError.message)
      setRows([])
    } else {
      setRows(data || [])
    }
    setLoading(false)
    refreshUnread()
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function markRead(row) {
    if (row.read_at) return
    const { error: rpcError } = await supabase.rpc('mark_notification_read', { target: row.id })
    if (rpcError) {
      setError(rpcError.message)
      return
    }
    await load()
  }

  async function markAllRead() {
    const { error: rpcError } = await supabase.rpc('mark_all_notifications_read')
    if (rpcError) {
      setError(rpcError.message)
      return
    }
    await load()
  }

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Bills, receipts, connection updates and committee notices for your account only."
        actions={
          unreadCount > 0 ? (
            <Button variant="outline" onClick={markAllRead}>
              Mark all read
            </Button>
          ) : null
        }
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card>
        {loading ? (
          <Spinner label="Loading notifications" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-slate-600">You have no notifications yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge tone={row.read_at ? 'neutral' : 'accent'}>
                      {row.read_at ? 'Read' : 'Unread'}
                    </Badge>
                    <span className="text-xs text-slate-500">
                      {NOTIFICATION_KIND_LABELS[row.kind] || row.kind}
                    </span>
                    <span className="text-xs text-slate-500">{formatDateTime(row.created_at)}</span>
                  </div>
                  <p className="font-medium text-brand-900">{row.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{row.body}</p>
                  {row.link_path ? (
                    <Link to={row.link_path} className="mt-2 inline-block text-sm font-medium text-brand-700 hover:underline">
                      Open related page
                    </Link>
                  ) : null}
                </div>
                {row.read_at ? null : (
                  <Button size="sm" variant="outline" onClick={() => markRead(row)}>
                    Mark read
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
