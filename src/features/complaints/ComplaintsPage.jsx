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
import { supabase } from '../../lib/supabase'
import {
  COMPLAINT_STATUS_LABELS,
  COMPLAINT_STATUS_TONES,
  COMPLAINT_STATUSES,
  PAGE_SIZE,
  ROLE_LABELS,
  STAFF_ROLES,
} from '../../utils/constants'
import { formatDateTime } from '../../utils/datetime'

const emptyForm = { memberId: '', connectionId: '', subject: '', body: '' }

export function ComplaintsPage() {
  const [rows, setRows] = useState([])
  const [members, setMembers] = useState([])
  const [connections, setConnections] = useState([])
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('openish')
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(null)
  const [editStatus, setEditStatus] = useState(COMPLAINT_STATUSES.OPEN)
  const [editAssigned, setEditAssigned] = useState('')
  const [editNotes, setEditNotes] = useState('')

  const load = useCallback(async () => {
    setError('')
    const [complaints, memberRows, connectionRows, staffRows] = await Promise.all([
      supabase
        .from('complaints')
        .select(
          'id, complaint_code, subject, body, status, resolution_notes, assigned_to, created_at, member_id, connection_id, members(full_name, member_code), areas(name), connections(connection_code), assignee:profiles!complaints_assigned_to_fkey(full_name)',
        )
        .order('created_at', { ascending: false }),
      supabase.from('members').select('id, full_name, member_code, is_active').eq('is_active', true).order('full_name'),
      supabase.from('connections').select('id, connection_code, member_id').order('created_at', { ascending: false }),
      supabase
        .from('profiles')
        .select('id, full_name, role')
        .in('role', STAFF_ROLES)
        .eq('is_active', true)
        .order('full_name'),
    ])
    if (complaints.error) {
      setError(complaints.error.message)
      setRows([])
    } else {
      setRows(complaints.data || [])
    }
    if (memberRows.error) setError(memberRows.error.message)
    else setMembers(memberRows.data || [])
    if (connectionRows.error) setError(connectionRows.error.message)
    else setConnections(connectionRows.data || [])
    if (staffRows.error) setError(staffRows.error.message)
    else setStaff(staffRows.data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (statusFilter === 'openish' && !['open', 'investigating'].includes(row.status)) return false
      if (statusFilter !== 'all' && statusFilter !== 'openish' && row.status !== statusFilter) return false
      if (!needle) return true
      const haystack = [
        row.complaint_code,
        row.subject,
        row.members?.full_name,
        row.members?.member_code,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [rows, query, statusFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const memberConnections = connections.filter((row) => row.member_id === form.memberId)

  async function handleCreate(event) {
    event.preventDefault()
    setError('')
    if (!form.memberId) {
      setError('Select the household.')
      return
    }
    setSaving(true)
    try {
      const { error: rpcError } = await supabase.rpc('submit_complaint', {
        subject: form.subject.trim(),
        body: form.body.trim(),
        connection_id: form.connectionId || null,
        target_member: form.memberId,
      })
      if (rpcError) throw rpcError
      setCreateOpen(false)
      setForm(emptyForm)
      await load()
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSaving(false)
    }
  }

  function openEdit(row) {
    setEditing(row)
    setEditStatus(row.status)
    setEditAssigned(row.assigned_to || '')
    setEditNotes(row.resolution_notes || '')
  }

  async function handleUpdate(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const { error: rpcError } = await supabase.rpc('update_complaint', {
        target: editing.id,
        new_status: editStatus,
        assigned_to: editAssigned || null,
        resolution_notes: editNotes,
      })
      if (rpcError) throw rpcError
      setEditing(null)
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
        title="Complaints"
        description="Track household service problems from open to resolved. Cashiers do not use this list. CNIC is never shown."
        actions={<Button onClick={() => setCreateOpen(true)}>Log complaint</Button>}
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="complaintSearch">Search</Label>
            <Input
              id="complaintSearch"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Reference, subject or member"
            />
          </div>
          <div>
            <Label htmlFor="complaintStatus">Status</Label>
            <Select
              id="complaintStatus"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="openish">Open and investigating</option>
              <option value="all">All statuses</option>
              {Object.values(COMPLAINT_STATUSES).map((status) => (
                <option key={status} value={status}>
                  {COMPLAINT_STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      <Card>
        {loading ? (
          <Spinner label="Loading complaints" />
        ) : (
          <>
            <Table
              columns={[
                { key: 'complaint_code', label: 'Reference' },
                {
                  key: 'member',
                  label: 'Member',
                  render: (row) =>
                    row.members ? `${row.members.full_name} (${row.members.member_code})` : '—',
                },
                { key: 'subject', label: 'Subject' },
                {
                  key: 'assigned',
                  label: 'Assigned',
                  render: (row) => row.assignee?.full_name || 'Unassigned',
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (row) => (
                    <Badge tone={COMPLAINT_STATUS_TONES[row.status] || 'neutral'}>
                      {COMPLAINT_STATUS_LABELS[row.status]}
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
              empty="No complaints match this filter."
            />
            <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Modal
        open={createOpen}
        title="Log complaint"
        onClose={() => setCreateOpen(false)}
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="staff-complaint-form" disabled={saving}>
              {saving ? 'Saving…' : 'Save complaint'}
            </Button>
          </>
        }
      >
        <form id="staff-complaint-form" className="space-y-4" onSubmit={handleCreate}>
          <div>
            <Label htmlFor="staffMember">Household</Label>
            <Select
              id="staffMember"
              value={form.memberId}
              onChange={(event) =>
                setForm((current) => ({ ...current, memberId: event.target.value, connectionId: '' }))
              }
              required
            >
              <option value="">Select member</option>
              {members.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.full_name} ({row.member_code})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="staffConnection" optional>
              Connection
            </Label>
            <Select
              id="staffConnection"
              value={form.connectionId}
              onChange={(event) => setForm((current) => ({ ...current, connectionId: event.target.value }))}
            >
              <option value="">Whole household</option>
              {memberConnections.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.connection_code || 'Pending application'}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="staffSubject">Subject</Label>
            <Input
              id="staffSubject"
              value={form.subject}
              onChange={(event) => setForm((current) => ({ ...current, subject: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="staffBody">Details</Label>
            <Textarea
              id="staffBody"
              rows={4}
              value={form.body}
              onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))}
              required
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editing)}
        title={editing ? editing.complaint_code : 'Update complaint'}
        onClose={() => setEditing(null)}
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="update-complaint-form" disabled={saving}>
              {saving ? 'Saving…' : 'Save update'}
            </Button>
          </>
        }
      >
        {editing ? (
          <form id="update-complaint-form" className="space-y-4" onSubmit={handleUpdate}>
            <p className="text-sm text-slate-600">
              {editing.members ? `${editing.members.full_name} (${editing.members.member_code})` : 'Household'}
              {' · '}
              {formatDateTime(editing.created_at)}
            </p>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{editing.body}</p>
            <div>
              <Label htmlFor="editStatus">Status</Label>
              <Select id="editStatus" value={editStatus} onChange={(event) => setEditStatus(event.target.value)}>
                {Object.values(COMPLAINT_STATUSES).map((status) => (
                  <option key={status} value={status}>
                    {COMPLAINT_STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="editAssigned" optional>
                Assigned staff
              </Label>
              <Select id="editAssigned" value={editAssigned} onChange={(event) => setEditAssigned(event.target.value)}>
                <option value="">Unassigned</option>
                {staff.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.full_name} ({ROLE_LABELS[row.role]})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="editNotes" optional={editStatus !== 'resolved' && editStatus !== 'closed'}>
                Resolution notes
              </Label>
              <Textarea
                id="editNotes"
                rows={4}
                value={editNotes}
                onChange={(event) => setEditNotes(event.target.value)}
              />
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  )
}
