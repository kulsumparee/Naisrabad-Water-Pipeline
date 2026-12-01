import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { Textarea } from '../../components/ui/Textarea'
import { useAuth } from '../../context/useAuth'
import { supabase } from '../../lib/supabase'
import {
  ANNOUNCEMENT_AUDIENCE_LABELS,
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_TYPE_LABELS,
  ANNOUNCEMENT_TYPES,
} from '../../utils/constants'
import { formatDateTime } from '../../utils/datetime'

const emptyForm = {
  type: ANNOUNCEMENT_TYPES.GENERAL,
  title: '',
  body: '',
  audience: ANNOUNCEMENT_AUDIENCES.ALL,
  areaId: '',
  visibleFrom: '',
  visibleUntil: '',
  startsAt: '',
  endsAt: '',
}

export function AnnouncementsPage() {
  const { profile } = useAuth()
  const [rows, setRows] = useState([])
  const [areas, setAreas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setError('')
    const [announcements, areaRows] = await Promise.all([
      supabase
        .from('announcements')
        .select('id, type, title, audience, is_published, published_at, visible_from, visible_until, area_id, areas(name)')
        .order('created_at', { ascending: false }),
      supabase.from('areas').select('id, name, is_active').order('name'),
    ])
    if (announcements.error) setError(announcements.error.message)
    else setRows(announcements.data || [])
    if (areaRows.error) setError(areaRows.error.message)
    else setAreas(areaRows.data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleCreate(event) {
    event.preventDefault()
    setError('')
    if (form.audience === ANNOUNCEMENT_AUDIENCES.AREA && !form.areaId) {
      setError('Select the village area for this announcement.')
      return
    }
    if (form.type === ANNOUNCEMENT_TYPES.INTERRUPTION && (!form.startsAt || !form.endsAt)) {
      setError('Interruption notices need a start and end time.')
      return
    }
    if (
      form.type === ANNOUNCEMENT_TYPES.INTERRUPTION &&
      new Date(form.endsAt) <= new Date(form.startsAt)
    ) {
      setError('Interruption end must be after the start.')
      return
    }
    if (form.visibleFrom && form.visibleUntil && form.visibleUntil < form.visibleFrom) {
      setError('Visible until cannot be before visible from.')
      return
    }
    setSaving(true)
    try {
      const { error: insertError } = await supabase.from('announcements').insert({
        type: form.type,
        title: form.title.trim(),
        body: form.body.trim(),
        audience: form.audience,
        area_id: form.audience === ANNOUNCEMENT_AUDIENCES.AREA ? form.areaId : null,
        visible_from: form.visibleFrom || null,
        visible_until: form.visibleUntil || null,
        starts_at: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        ends_at: form.endsAt ? new Date(form.endsAt).toISOString() : null,
        created_by: profile.id,
      })
      if (insertError) throw insertError
      setOpen(false)
      setForm(emptyForm)
      await load()
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handlePublish(row, publish) {
    setError('')
    const name = publish ? 'publish_announcement' : 'unpublish_announcement'
    const { error: rpcError } = await supabase.rpc(name, { target: row.id })
    if (rpcError) {
      setError(rpcError.message)
      return
    }
    await load()
  }

  return (
    <div>
      <PageHeader
        title="Announcements"
        description="Publish English committee notices and water interruption messages. Members only see published notices that are still in date."
        actions={<Button onClick={() => setOpen(true)}>New announcement</Button>}
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card>
        {loading ? (
          <Spinner label="Loading announcements" />
        ) : (
          <Table
            columns={[
              { key: 'title', label: 'Title' },
              {
                key: 'type',
                label: 'Type',
                render: (row) => ANNOUNCEMENT_TYPE_LABELS[row.type],
              },
              {
                key: 'audience',
                label: 'Audience',
                render: (row) =>
                  row.audience === ANNOUNCEMENT_AUDIENCES.AREA
                    ? row.areas?.name || 'One area'
                    : ANNOUNCEMENT_AUDIENCE_LABELS[row.audience],
              },
              {
                key: 'published',
                label: 'Published',
                render: (row) => (row.published_at ? formatDateTime(row.published_at) : '—'),
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <Badge tone={row.is_published ? 'success' : 'warning'}>
                    {row.is_published ? 'Published' : 'Draft'}
                  </Badge>
                ),
              },
              {
                key: 'actions',
                label: 'Actions',
                render: (row) => (
                  <Button
                    size="sm"
                    variant={row.is_published ? 'outline' : 'secondary'}
                    onClick={() => handlePublish(row, !row.is_published)}
                  >
                    {row.is_published ? 'Unpublish' : 'Publish'}
                  </Button>
                ),
              },
            ]}
            rows={rows}
            empty="No announcements yet. Create a draft, then publish it to members."
          />
        )}
      </Card>

      <Modal
        open={open}
        title="New announcement"
        onClose={() => setOpen(false)}
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="announcement-form" disabled={saving}>
              {saving ? 'Saving…' : 'Save draft'}
            </Button>
          </>
        }
      >
        <form id="announcement-form" className="space-y-4" onSubmit={handleCreate}>
          <div>
            <Label htmlFor="announcementType">Type</Label>
            <Select
              id="announcementType"
              value={form.type}
              onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}
            >
              {Object.values(ANNOUNCEMENT_TYPES).map((type) => (
                <option key={type} value={type}>
                  {ANNOUNCEMENT_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="announcementTitle">Title</Label>
            <Input
              id="announcementTitle"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="announcementBody">Message</Label>
            <Textarea
              id="announcementBody"
              rows={5}
              value={form.body}
              onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="announcementAudience">Audience</Label>
            <Select
              id="announcementAudience"
              value={form.audience}
              onChange={(event) => setForm((current) => ({ ...current, audience: event.target.value }))}
            >
              {Object.values(ANNOUNCEMENT_AUDIENCES).map((audience) => (
                <option key={audience} value={audience}>
                  {ANNOUNCEMENT_AUDIENCE_LABELS[audience]}
                </option>
              ))}
            </Select>
          </div>
          {form.audience === ANNOUNCEMENT_AUDIENCES.AREA ? (
            <div>
              <Label htmlFor="announcementArea">Village area</Label>
              <Select
                id="announcementArea"
                value={form.areaId}
                onChange={(event) => setForm((current) => ({ ...current, areaId: event.target.value }))}
                required
              >
                <option value="">Select area</option>
                {areas.filter((area) => area.is_active).map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="visibleFrom" optional>
                Visible from
              </Label>
              <Input
                id="visibleFrom"
                type="date"
                value={form.visibleFrom}
                onChange={(event) => setForm((current) => ({ ...current, visibleFrom: event.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="visibleUntil" optional>
                Visible until
              </Label>
              <Input
                id="visibleUntil"
                type="date"
                value={form.visibleUntil}
                onChange={(event) => setForm((current) => ({ ...current, visibleUntil: event.target.value }))}
              />
            </div>
          </div>
          {form.type === ANNOUNCEMENT_TYPES.INTERRUPTION ? (
            <>
              <div>
                <Label htmlFor="interruptStart">Interruption starts</Label>
                <Input
                  id="interruptStart"
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))}
                  required
                />
              </div>
              <div>
                <Label htmlFor="interruptEnd">Interruption ends</Label>
                <Input
                  id="interruptEnd"
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))}
                  required
                />
              </div>
            </>
          ) : null}
        </form>
      </Modal>
    </div>
  )
}
