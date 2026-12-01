import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Pagination } from '../../components/common/Pagination'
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
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_STATUS_TONES,
  MAINTENANCE_STATUSES,
  PAGE_SIZE,
  ROLE_LABELS,
  STAFF_ROLES,
} from '../../utils/constants'

const emptyForm = {
  title: '',
  description: '',
  areaId: '',
  assignedTo: '',
  scheduledFor: '',
  status: MAINTENANCE_STATUSES.PLANNED,
  resolutionNotes: '',
}

export function MaintenancePage() {
  const { profile } = useAuth()
  const [rows, setRows] = useState([])
  const [areas, setAreas] = useState([])
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('active')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setError('')
    const [jobs, areaRows, staffRows] = await Promise.all([
      supabase
        .from('maintenance_jobs')
        .select(
          'id, job_code, title, description, status, scheduled_for, completed_at, resolution_notes, area_id, assigned_to, created_at, areas(name), assignee:profiles!maintenance_jobs_assigned_to_fkey(full_name)',
        )
        .order('created_at', { ascending: false }),
      supabase.from('areas').select('id, name, is_active').order('name'),
      supabase
        .from('profiles')
        .select('id, full_name, role')
        .in('role', STAFF_ROLES)
        .eq('is_active', true)
        .order('full_name'),
    ])
    if (jobs.error) {
      setError(jobs.error.message)
      setRows([])
    } else {
      setRows(jobs.data || [])
    }
    if (areaRows.error) setError(areaRows.error.message)
    else setAreas(areaRows.data || [])
    if (staffRows.error) setError(staffRows.error.message)
    else setStaff(staffRows.data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (statusFilter === 'active') return ['planned', 'in_progress'].includes(row.status)
      if (statusFilter === 'all') return true
      return row.status === statusFilter
    })
  }, [rows, statusFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setOpen(true)
  }

  function openEdit(row) {
    setEditing(row)
    setForm({
      title: row.title,
      description: row.description,
      areaId: row.area_id || '',
      assignedTo: row.assigned_to || '',
      scheduledFor: row.scheduled_for || '',
      status: row.status,
      resolutionNotes: row.resolution_notes || '',
    })
    setOpen(true)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (
      ['completed', 'cancelled'].includes(form.status) &&
      form.resolutionNotes.trim().length < 3
    ) {
      setError('Add a completion note of at least 3 characters.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        area_id: form.areaId || null,
        assigned_to: form.assignedTo || null,
        scheduled_for: form.scheduledFor || null,
        status: form.status,
        resolution_notes: form.resolutionNotes.trim() || null,
        completed_at:
          form.status === 'completed'
            ? editing?.completed_at || new Date().toISOString()
            : null,
      }
      if (editing) {
        const { error: updateError } = await supabase
          .from('maintenance_jobs')
          .update(payload)
          .eq('id', editing.id)
        if (updateError) throw updateError
      } else {
        const { error: insertError } = await supabase.from('maintenance_jobs').insert({
          ...payload,
          created_by: profile.id,
        })
        if (insertError) throw insertError
      }
      setOpen(false)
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
        title="Maintenance"
        description="Log pipeline and infrastructure work by village area, assign staff, and record completion notes. Members do not see this list."
        actions={<Button onClick={openCreate}>Add maintenance record</Button>}
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card className="mb-4">
        <Label htmlFor="maintenanceStatus">Status</Label>
        <Select
          id="maintenanceStatus"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value)
            setPage(1)
          }}
        >
          <option value="active">Planned and in progress</option>
          <option value="all">All statuses</option>
          {Object.values(MAINTENANCE_STATUSES).map((status) => (
            <option key={status} value={status}>
              {MAINTENANCE_STATUS_LABELS[status]}
            </option>
          ))}
        </Select>
      </Card>

      <Card>
        {loading ? (
          <Spinner label="Loading maintenance" />
        ) : (
          <>
            <Table
              columns={[
                { key: 'job_code', label: 'Reference' },
                { key: 'title', label: 'Work' },
                {
                  key: 'area',
                  label: 'Area',
                  render: (row) => row.areas?.name || 'Whole scheme',
                },
                {
                  key: 'staff',
                  label: 'Assigned',
                  render: (row) => row.assignee?.full_name || 'Unassigned',
                },
                {
                  key: 'scheduled_for',
                  label: 'Scheduled',
                  render: (row) => row.scheduled_for || '—',
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (row) => (
                    <Badge tone={MAINTENANCE_STATUS_TONES[row.status] || 'neutral'}>
                      {MAINTENANCE_STATUS_LABELS[row.status]}
                    </Badge>
                  ),
                },
                {
                  key: 'actions',
                  label: 'Actions',
                  render: (row) => (
                    <Button size="sm" variant="secondary" onClick={() => openEdit(row)}>
                      Update
                    </Button>
                  ),
                },
              ]}
              rows={paged}
              empty="No maintenance records match this filter."
            />
            <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Modal
        open={open}
        title={editing ? `Update ${editing.job_code}` : 'Add maintenance record'}
        onClose={() => setOpen(false)}
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="maintenance-form" disabled={saving}>
              {saving ? 'Saving…' : 'Save record'}
            </Button>
          </>
        }
      >
        <form id="maintenance-form" className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <Label htmlFor="jobTitle">Title</Label>
            <Input
              id="jobTitle"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="jobDescription">Work description</Label>
            <Textarea
              id="jobDescription"
              rows={4}
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="jobArea" optional>
              Village area
            </Label>
            <Select
              id="jobArea"
              value={form.areaId}
              onChange={(event) => setForm((current) => ({ ...current, areaId: event.target.value }))}
            >
              <option value="">Whole scheme</option>
              {areas.filter((area) => area.is_active || area.id === form.areaId).map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="jobStaff" optional>
              Assigned staff
            </Label>
            <Select
              id="jobStaff"
              value={form.assignedTo}
              onChange={(event) => setForm((current) => ({ ...current, assignedTo: event.target.value }))}
            >
              <option value="">Unassigned</option>
              {staff.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.full_name} ({ROLE_LABELS[row.role]})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="jobDate" optional>
              Scheduled for
            </Label>
            <Input
              id="jobDate"
              type="date"
              value={form.scheduledFor}
              onChange={(event) => setForm((current) => ({ ...current, scheduledFor: event.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="jobStatus">Status</Label>
            <Select
              id="jobStatus"
              value={form.status}
              onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
            >
              {Object.values(MAINTENANCE_STATUSES).map((status) => (
                <option key={status} value={status}>
                  {MAINTENANCE_STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="jobNotes" optional={form.status !== 'completed' && form.status !== 'cancelled'}>
              Completion notes
            </Label>
            <Textarea
              id="jobNotes"
              rows={3}
              value={form.resolutionNotes}
              onChange={(event) => setForm((current) => ({ ...current, resolutionNotes: event.target.value }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}
