import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Card, CardHeader } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { supabase } from '../../lib/supabase'
import { WEEKDAY_LABELS } from '../../utils/constants'
import { formatDateTime, formatTime } from '../../utils/datetime'

export function MemberSchedulePage() {
  const [slots, setSlots] = useState([])
  const [interruptions, setInterruptions] = useState([])
  const [areas, setAreas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    async function load() {
      const [slotRows, notices, household] = await Promise.all([
        supabase
          .from('distribution_slots')
          .select('id, area_id, weekday, starts_at, ends_at, notes, areas(name)')
          .eq('is_active', true)
          .order('weekday'),
        supabase
          .from('announcements')
          .select('id, title, body, starts_at, ends_at, published_at, areas(name)')
          .eq('type', 'interruption')
          .eq('is_published', true)
          .order('starts_at', { ascending: false }),
        supabase.from('members').select('id, area_id, areas(name)'),
      ])

      if (!mounted) return

      const firstError = slotRows.error || notices.error || household.error
      if (firstError) {
        setError(firstError.message)
        setSlots([])
        setInterruptions([])
        setAreas([])
      } else {
        setSlots(slotRows.data || [])
        setInterruptions(notices.data || [])
        setAreas((household.data || []).map((row) => row.areas?.name).filter(Boolean))
      }
      setLoading(false)
    }

    load()
    return () => {
      mounted = false
    }
  }, [])

  const areaLabel = useMemo(() => {
    const unique = [...new Set(areas)]
    if (unique.length === 0) return ''
    return unique.join(', ')
  }, [areas])

  return (
    <div>
      <PageHeader
        title="Water schedule"
        description={
          areaLabel
            ? `Distribution times for ${areaLabel}. Other village areas stay hidden.`
            : 'Distribution days, timings and interruption notices for your village area.'
        }
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      {loading ? <Spinner label="Loading your schedule" className="mb-4" /> : null}

      <Card className="mb-4">
        <CardHeader
          title="Weekly distribution"
          description="These are the active times the committee has published for your area."
        />
        {loading ? null : (
          <Table
            columns={[
              { key: 'area', label: 'Village area', render: (row) => row.areas?.name || '—' },
              { key: 'weekday', label: 'Day', render: (row) => WEEKDAY_LABELS[row.weekday] },
              {
                key: 'timing',
                label: 'Timing',
                render: (row) => `${formatTime(row.starts_at)} – ${formatTime(row.ends_at)}`,
              },
              {
                key: 'notes',
                label: 'Notes',
                render: (row) => row.notes || '—',
              },
            ]}
            rows={slots}
            empty={
              areaLabel
                ? 'No water times are published for your village area yet.'
                : 'Your household is not assigned to a village area yet, so no schedule can be shown.'
            }
          />
        )}
      </Card>

      <Card>
        <CardHeader
          title="Interruption notices"
          description="Published water interruptions that apply to all members or to your area."
        />
        {loading ? null : interruptions.length === 0 ? (
          <p className="text-sm text-slate-600">No interruption notices right now.</p>
        ) : (
          <ul className="space-y-3">
            {interruptions.map((row) => (
              <li key={row.id} className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge tone="warning">Water interruption</Badge>
                  <span className="text-sm text-slate-600">{row.areas?.name || 'All members'}</span>
                </div>
                <h3 className="font-semibold text-brand-900">{row.title}</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{row.body}</p>
                <p className="mt-2 text-xs text-slate-600">
                  {formatDateTime(row.starts_at)} – {formatDateTime(row.ends_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
