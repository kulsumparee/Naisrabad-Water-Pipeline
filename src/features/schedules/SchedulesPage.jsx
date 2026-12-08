import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { ActionMenu } from '../../components/ui/ActionMenu'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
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
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_TYPES,
  WEEKDAY_LABELS,
  WEEKDAYS,
} from '../../utils/constants'
import { formatDateTime, formatTime, fromDatetimeLocal } from '../../utils/datetime'

const emptySlot = {
  areaId: '',
  weekday: 'monday',
  startsAt: '06:00',
  endsAt: '08:00',
  notes: '',
}

const emptyInterruption = {
  title: '',
  body: '',
  areaId: '',
  startsAt: '',
  endsAt: '',
}

export function SchedulesPage() {
  const { profile } = useAuth()
  const [areas, setAreas] = useState([])
  const [slots, setSlots] = useState([])
  const [interruptions, setInterruptions] = useState([])
  const [areaFilter, setAreaFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [slotOpen, setSlotOpen] = useState(false)
  const [slotForm, setSlotForm] = useState(emptySlot)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [noticeForm, setNoticeForm] = useState(emptyInterruption)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setError('')
    const [areasResult, slotsResult, noticesResult] = await Promise.all([
      supabase.from('areas').select('id, name, is_active').order('name'),
      supabase
        .from('distribution_slots')
        .select('id, area_id, weekday, starts_at, ends_at, notes, is_active, areas(name)')
        .order('weekday'),
      supabase
        .from('announcements')
        .select('id, title, starts_at, ends_at, is_published, area_id, areas(name)')
        .eq('type', 'interruption')
        .order('starts_at', { ascending: false }),
    ])
    if (areasResult.error) setError(areasResult.error.message)
    else setAreas(areasResult.data || [])
    if (slotsResult.error) setError(slotsResult.error.message)
    else setSlots(slotsResult.data || [])
    if (noticesResult.error) setError(noticesResult.error.message)
    else setInterruptions(noticesResult.data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filteredSlots = useMemo(
    () => (areaFilter ? slots.filter((row) => row.area_id === areaFilter) : slots),
    [slots, areaFilter],
  )

  async function handleSlot(event) {
    event.preventDefault()
    setError('')
    if (!slotForm.areaId) {
      setError('Select a village area for the schedule.')
      return
    }
    if (slotForm.endsAt <= slotForm.startsAt) {
      setError('End time must be after start time.')
      return
    }
    setSaving(true)
    try {
      const { error: insertError } = await supabase.from('distribution_slots').insert({
        area_id: slotForm.areaId,
        weekday: slotForm.weekday,
        starts_at: slotForm.startsAt,
        ends_at: slotForm.endsAt,
        notes: slotForm.notes.trim() || null,
        created_by: profile.id,
      })
      if (insertError) throw insertError
      setSlotOpen(false)
      setSlotForm(emptySlot)
      await load()
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleSlotStatus(row, isActive) {
    setError('')
    const { error: updateError } = await supabase
      .from('distribution_slots')
      .update({ is_active: isActive })
      .eq('id', row.id)
    if (updateError) {
      setError(updateError.message)
      return
    }
    await load()
  }

  async function handleInterruption(event) {
    event.preventDefault()
    setError('')
    if (noticeForm.title.trim().length < 3 || noticeForm.body.trim().length < 10) {
      setError('Enter a title of at least 3 characters and a message of at least 10.')
      return
    }
    if (!noticeForm.startsAt || !noticeForm.endsAt) {
      setError('Set the interruption start and end.')
      return
    }
    if (new Date(noticeForm.endsAt) <= new Date(noticeForm.startsAt)) {
      setError('Interruption end must be after the start.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        type: ANNOUNCEMENT_TYPES.INTERRUPTION,
        title: noticeForm.title.trim(),
        body: noticeForm.body.trim(),
        audience: noticeForm.areaId ? ANNOUNCEMENT_AUDIENCES.AREA : ANNOUNCEMENT_AUDIENCES.ALL,
        area_id: noticeForm.areaId || null,
        starts_at: fromDatetimeLocal(noticeForm.startsAt),
        ends_at: fromDatetimeLocal(noticeForm.endsAt),
        created_by: profile.id,
      }
      const { data, error: insertError } = await supabase
        .from('announcements')
        .insert(payload)
        .select('id')
        .single()
      if (insertError) throw insertError
      const { error: publishError } = await supabase.rpc('publish_announcement', { target: data.id })
      if (publishError) throw publishError
      setNoticeOpen(false)
      setNoticeForm(emptyInterruption)
      await load()
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Water schedules"
        description="Set weekly distribution times for each village area and publish interruption notices. Members see only their area."
        actions={
          <>
            <Button variant="secondary" onClick={() => setNoticeOpen(true)}>
              Interruption notice
            </Button>
            <Button onClick={() => setSlotOpen(true)}>Create schedule</Button>
          </>
        }
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card className="mb-4">
        <Label htmlFor="scheduleArea">Filter by area</Label>
        <Select id="scheduleArea" value={areaFilter} onChange={(event) => setAreaFilter(event.target.value)}>
          <option value="">All village areas</option>
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
            </option>
          ))}
        </Select>
      </Card>

      <Card className="mb-4">
        <CardHeader title="Weekly distribution" description="Active times are shown to members of that village area." />
        {loading ? (
          <Spinner label="Loading schedules" />
        ) : (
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
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <Badge tone={row.is_active ? 'success' : 'danger'}>
                    {row.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                ),
              },
              {
                key: 'actions',
                label: 'Actions',
                className: 'w-14 text-right',
                render: (row) => (
                  <ActionMenu
                    label={`Actions for ${row.areas?.name || 'water time'}`}
                    items={[
                      {
                        label: row.is_active ? 'Deactivate' : 'Activate',
                        tone: row.is_active ? 'danger' : undefined,
                        onSelect: () => handleSlotStatus(row, !row.is_active),
                      },
                    ]}
                  />
                ),
              },
            ]}
            rows={filteredSlots}
            empty="No distribution times yet. Create a schedule for a village area."
          />
        )}
      </Card>

      <Card>
        <CardHeader title="Interruption notices" description="Published interruptions appear on the member schedule." />
        <Table
          columns={[
            { key: 'title', label: 'Title' },
            {
              key: 'area',
              label: 'Area',
              render: (row) => row.areas?.name || 'All members',
            },
            {
              key: 'window',
              label: 'From / to',
              render: (row) => `${formatDateTime(row.starts_at)} – ${formatDateTime(row.ends_at)}`,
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
          ]}
          rows={interruptions}
          empty="No interruption notices yet."
        />
      </Card>

      <Modal
        open={slotOpen}
        title="Create schedule"
        onClose={() => setSlotOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setSlotOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="slot-form" disabled={saving}>
              {saving ? 'Saving…' : 'Save schedule'}
            </Button>
          </>
        }
      >
        <form id="slot-form" className="space-y-4" onSubmit={handleSlot}>
          <div>
            <Label htmlFor="slotArea">Village area</Label>
            <Select
              id="slotArea"
              value={slotForm.areaId}
              onChange={(event) => setSlotForm((current) => ({ ...current, areaId: event.target.value }))}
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
          <div>
            <Label htmlFor="slotDay">Day</Label>
            <Select
              id="slotDay"
              value={slotForm.weekday}
              onChange={(event) => setSlotForm((current) => ({ ...current, weekday: event.target.value }))}
            >
              {WEEKDAYS.map((day) => (
                <option key={day} value={day}>
                  {WEEKDAY_LABELS[day]}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="slotStart">Starts</Label>
              <Input
                id="slotStart"
                type="time"
                value={slotForm.startsAt}
                onChange={(event) => setSlotForm((current) => ({ ...current, startsAt: event.target.value }))}
                required
              />
            </div>
            <div>
              <Label htmlFor="slotEnd">Ends</Label>
              <Input
                id="slotEnd"
                type="time"
                value={slotForm.endsAt}
                onChange={(event) => setSlotForm((current) => ({ ...current, endsAt: event.target.value }))}
                required
              />
            </div>
          </div>
          <div>
            <Label htmlFor="slotNotes" optional>
              Notes
            </Label>
            <Textarea
              id="slotNotes"
              rows={2}
              value={slotForm.notes}
              onChange={(event) => setSlotForm((current) => ({ ...current, notes: event.target.value }))}
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={noticeOpen}
        title="Water interruption notice"
        onClose={() => setNoticeOpen(false)}
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setNoticeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="notice-form" disabled={saving}>
              {saving ? 'Publishing…' : 'Publish notice'}
            </Button>
          </>
        }
      >
        <form id="notice-form" className="space-y-4" onSubmit={handleInterruption}>
          <div>
            <Label htmlFor="noticeTitle">Title</Label>
            <Input
              id="noticeTitle"
              value={noticeForm.title}
              onChange={(event) => setNoticeForm((current) => ({ ...current, title: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="noticeBody">Message</Label>
            <Textarea
              id="noticeBody"
              rows={4}
              value={noticeForm.body}
              onChange={(event) => setNoticeForm((current) => ({ ...current, body: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="noticeArea" optional>
              Village area
            </Label>
            <Select
              id="noticeArea"
              value={noticeForm.areaId}
              onChange={(event) => setNoticeForm((current) => ({ ...current, areaId: event.target.value }))}
            >
              <option value="">All members</option>
              {areas.filter((area) => area.is_active).map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="noticeStart">Starts</Label>
            <Input
              id="noticeStart"
              type="datetime-local"
              value={noticeForm.startsAt}
              onChange={(event) => setNoticeForm((current) => ({ ...current, startsAt: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="noticeEnd">Ends</Label>
            <Input
              id="noticeEnd"
              type="datetime-local"
              value={noticeForm.endsAt}
              onChange={(event) => setNoticeForm((current) => ({ ...current, endsAt: event.target.value }))}
              required
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}
