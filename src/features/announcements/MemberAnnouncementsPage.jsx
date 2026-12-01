import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { supabase } from '../../lib/supabase'
import { ANNOUNCEMENT_TYPE_LABELS } from '../../utils/constants'
import { formatDateTime } from '../../utils/datetime'

export function MemberAnnouncementsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    async function load() {
      const { data, error: loadError } = await supabase
        .from('announcements')
        .select('id, type, title, body, published_at, starts_at, ends_at, areas(name)')
        .eq('is_published', true)
        .order('published_at', { ascending: false })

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
        title="Announcements"
        description="Committee notices and water interruption messages published for your household. Drafts and other areas stay hidden."
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card>
        {loading ? (
          <Spinner label="Loading announcements" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-slate-600">No published announcements for you right now.</p>
        ) : (
          <ul className="space-y-4">
            {rows.map((row) => (
              <li key={row.id} className="rounded-lg border border-slate-200 p-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge tone={row.type === 'interruption' ? 'warning' : 'brand'}>
                    {ANNOUNCEMENT_TYPE_LABELS[row.type]}
                  </Badge>
                  <span className="text-sm text-slate-600">{row.areas?.name || 'All members'}</span>
                </div>
                <h2 className="font-semibold text-brand-900">{row.title}</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{row.body}</p>
                <p className="mt-3 text-xs text-slate-500">
                  Published {formatDateTime(row.published_at)}
                  {row.type === 'interruption'
                    ? ` · ${formatDateTime(row.starts_at)} – ${formatDateTime(row.ends_at)}`
                    : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
