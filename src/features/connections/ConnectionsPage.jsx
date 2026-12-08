import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Pagination } from '../../components/common/Pagination'
import { ActionMenu } from '../../components/ui/ActionMenu'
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
  CONNECTION_CATEGORIES,
  CONNECTION_CATEGORY_LABELS,
  CONNECTION_STATUS_LABELS,
  CONNECTION_STATUS_TONES,
  CONNECTION_STATUSES,
  PAGE_SIZE,
} from '../../utils/constants'

const emptyApplication = {
  memberId: '',
  category: CONNECTION_CATEGORIES.RESIDENTIAL,
  areaId: '',
  notes: '',
}

export function ConnectionsPage() {
  const { profile } = useAuth()
  const [rows, setRows] = useState([])
  const [members, setMembers] = useState([])
  const [areas, setAreas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [areaFilter, setAreaFilter] = useState('')
  const [page, setPage] = useState(1)
  const [applyOpen, setApplyOpen] = useState(false)
  const [form, setForm] = useState(emptyApplication)
  const [saving, setSaving] = useState(false)
  const [review, setReview] = useState(null)
  const [reviewAreaId, setReviewAreaId] = useState('')
  const [reviewReason, setReviewReason] = useState('')
  const [service, setService] = useState(null)
  const [serviceStatus, setServiceStatus] = useState(CONNECTION_STATUSES.DISCONNECTED)
  const [serviceReason, setServiceReason] = useState('')
  const [history, setHistory] = useState(null)
  const [events, setEvents] = useState([])

  const load = useCallback(async () => {
    setError('')
    const [connectionsResult, membersResult, areasResult] = await Promise.all([
      supabase
        .from('connections')
        .select(
          'id, connection_code, member_id, category, area_id, status, application_notes, created_at, members(full_name, member_code), areas(name)',
        )
        .order('created_at', { ascending: false }),
      supabase
        .from('members')
        .select('id, member_code, full_name, is_active')
        .eq('is_active', true)
        .order('full_name'),
      supabase.from('areas').select('id, name, is_active').order('name'),
    ])

    if (connectionsResult.error) {
      setError(connectionsResult.error.message)
      setRows([])
    } else {
      setRows(connectionsResult.data || [])
    }
    if (membersResult.error) setError(membersResult.error.message)
    else setMembers(membersResult.data || [])
    if (areasResult.error) setError(areasResult.error.message)
    else setAreas(areasResult.data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false
      if (areaFilter && row.area_id !== areaFilter) return false
      if (!needle) return true
      const haystack = [
        row.connection_code,
        row.members?.member_code,
        row.members?.full_name,
        row.areas?.name,
        CONNECTION_CATEGORY_LABELS[row.category],
        CONNECTION_STATUS_LABELS[row.status],
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [rows, query, statusFilter, areaFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const activeAreas = areas.filter((area) => area.is_active)

  async function handleApply(event) {
    event.preventDefault()
    setError('')
    if (!form.memberId) {
      setError('Select the member applying for a connection.')
      return
    }
    setSaving(true)
    try {
      const { error: insertError } = await supabase.from('connections').insert({
        member_id: form.memberId,
        category: form.category,
        area_id: form.areaId || null,
        application_notes: form.notes.trim() || null,
        created_by: profile.id,
      })
      if (insertError) throw insertError
      setApplyOpen(false)
      setForm(emptyApplication)
      await load()
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleReview(approve) {
    setError('')
    if (approve && !(reviewAreaId || review.area_id)) {
      setError('Assign a village area before approving the application.')
      return
    }
    if (!approve && reviewReason.trim().length < 3) {
      setError('Enter a rejection reason of at least 3 characters.')
      return
    }
    setSaving(true)
    try {
      const { error: rpcError } = await supabase.rpc('review_connection', {
        connection_id: review.id,
        approve,
        area_id: reviewAreaId || review.area_id || null,
        reason: reviewReason.trim() || null,
      })
      if (rpcError) throw rpcError
      setReview(null)
      setReviewReason('')
      await load()
    } catch (reviewError) {
      setError(reviewError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleService(event) {
    event.preventDefault()
    setError('')
    if (serviceReason.trim().length < 3) {
      setError('Enter a reason of at least 3 characters.')
      return
    }
    setSaving(true)
    try {
      const { error: rpcError } = await supabase.rpc('set_connection_service_status', {
        connection_id: service.id,
        new_status: serviceStatus,
        reason: serviceReason.trim(),
      })
      if (rpcError) throw rpcError
      setService(null)
      setServiceReason('')
      await load()
    } catch (serviceError) {
      setError(serviceError.message)
    } finally {
      setSaving(false)
    }
  }

  async function openHistory(row) {
    setError('')
    const { data, error: loadError } = await supabase
      .from('connection_status_events')
      .select('id, from_status, to_status, reason, created_at')
      .eq('connection_id', row.id)
      .order('created_at', { ascending: false })

    if (loadError) {
      setError(loadError.message)
      return
    }
    setHistory(row)
    setEvents(data || [])
  }

  const columns = [
    {
      key: 'connection_code',
      label: 'Connection code',
      render: (row) => row.connection_code || '—',
    },
    {
      key: 'member',
      label: 'Member',
      render: (row) =>
        row.members ? `${row.members.full_name} (${row.members.member_code})` : '—',
    },
    {
      key: 'category',
      label: 'Category',
      render: (row) => CONNECTION_CATEGORY_LABELS[row.category],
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
    {
      key: 'actions',
      label: 'Actions',
      className: 'w-14 text-right',
      render: (row) => (
        <ActionMenu
          label={`Actions for ${row.connection_code || 'tap'}`}
          items={[
            { label: 'History', onSelect: () => openHistory(row) },
            row.status === CONNECTION_STATUSES.APPLIED
              ? {
                  label: 'Review',
                  onSelect: () => {
                    setReview(row)
                    setReviewAreaId(row.area_id || '')
                    setReviewReason('')
                  },
                }
              : null,
            [
              CONNECTION_STATUSES.ACTIVE,
              CONNECTION_STATUSES.DISCONNECTED,
              CONNECTION_STATUSES.SUSPENDED,
            ].includes(row.status)
              ? {
                  label: 'Change status',
                  onSelect: () => {
                    setService(row)
                    setServiceStatus(
                      row.status === CONNECTION_STATUSES.ACTIVE
                        ? CONNECTION_STATUSES.DISCONNECTED
                        : CONNECTION_STATUSES.ACTIVE,
                    )
                    setServiceReason('')
                  },
                }
              : null,
          ]}
        />
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Water connections"
        description="Register residential or commercial applications, approve them into a village area with a unique connection code, and keep a reasoned status history. No billing amounts are stored here."
        actions={<Button onClick={() => setApplyOpen(true)}>New application</Button>}
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card className="mb-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <Label htmlFor="connectionSearch">Search</Label>
            <Input
              id="connectionSearch"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Code, member or area"
            />
          </div>
          <div>
            <Label htmlFor="connectionStatusFilter">Status</Label>
            <Select
              id="connectionStatusFilter"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">All statuses</option>
              {Object.values(CONNECTION_STATUSES).map((status) => (
                <option key={status} value={status}>
                  {CONNECTION_STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="connectionAreaFilter">Area</Label>
            <Select
              id="connectionAreaFilter"
              value={areaFilter}
              onChange={(event) => {
                setAreaFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All areas</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      <Card>
        {loading ? (
          <Spinner label="Loading connections" />
        ) : (
          <>
            <Table
              columns={columns}
              rows={paged}
              empty="No connection applications yet. Register a member first, then create an application."
            />
            <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Modal
        open={applyOpen}
        title="New connection application"
        onClose={() => setApplyOpen(false)}
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="application-form" disabled={saving}>
              {saving ? 'Saving…' : 'Submit application'}
            </Button>
          </>
        }
      >
        <form id="application-form" className="space-y-4" onSubmit={handleApply}>
          <div>
            <Label htmlFor="applicationMember">Member</Label>
            <Select
              id="applicationMember"
              value={form.memberId}
              onChange={(event) => setForm((current) => ({ ...current, memberId: event.target.value }))}
              required
            >
              <option value="">Select member</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name} ({member.member_code})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="applicationCategory">Category</Label>
            <Select
              id="applicationCategory"
              value={form.category}
              onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
            >
              {Object.values(CONNECTION_CATEGORIES).map((category) => (
                <option key={category} value={category}>
                  {CONNECTION_CATEGORY_LABELS[category]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="applicationArea" optional>
              Proposed village area
            </Label>
            <Select
              id="applicationArea"
              value={form.areaId}
              onChange={(event) => setForm((current) => ({ ...current, areaId: event.target.value }))}
            >
              <option value="">Assign on approval</option>
              {activeAreas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="applicationNotes" optional>
              Notes
            </Label>
            <Textarea
              id="applicationNotes"
              rows={3}
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(review)}
        title="Review application"
        onClose={() => setReview(null)}
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setReview(null)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={saving} onClick={() => handleReview(false)}>
              Reject
            </Button>
            <Button disabled={saving} onClick={() => handleReview(true)}>
              {saving ? 'Saving…' : 'Approve'}
            </Button>
          </>
        }
      >
        {review ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {review.members?.full_name} ({review.members?.member_code}) applied for a{' '}
              {CONNECTION_CATEGORY_LABELS[review.category].toLowerCase()} connection.
            </p>
            <div>
              <Label htmlFor="reviewArea">Village area</Label>
              <Select
                id="reviewArea"
                value={reviewAreaId}
                onChange={(event) => setReviewAreaId(event.target.value)}
              >
                <option value="">Select area</option>
                {activeAreas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="reviewReason" optional>
                Reason
              </Label>
              <Textarea
                id="reviewReason"
                rows={3}
                value={reviewReason}
                onChange={(event) => setReviewReason(event.target.value)}
                placeholder="Required when rejecting"
              />
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(service)}
        title="Change connection status"
        onClose={() => setService(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setService(null)}>
              Cancel
            </Button>
            <Button type="submit" form="service-form" disabled={saving}>
              {saving ? 'Saving…' : 'Save status'}
            </Button>
          </>
        }
      >
        {service ? (
          <form id="service-form" className="space-y-4" onSubmit={handleService}>
            <p className="text-sm text-slate-600">
              {service.connection_code} is currently {CONNECTION_STATUS_LABELS[service.status].toLowerCase()}.
            </p>
            <div>
              <Label htmlFor="serviceStatus">New status</Label>
              <Select
                id="serviceStatus"
                value={serviceStatus}
                onChange={(event) => setServiceStatus(event.target.value)}
              >
                {service.status !== CONNECTION_STATUSES.ACTIVE ? (
                  <option value={CONNECTION_STATUSES.ACTIVE}>Active</option>
                ) : null}
                {service.status !== CONNECTION_STATUSES.DISCONNECTED ? (
                  <option value={CONNECTION_STATUSES.DISCONNECTED}>Disconnected</option>
                ) : null}
                {service.status !== CONNECTION_STATUSES.SUSPENDED ? (
                  <option value={CONNECTION_STATUSES.SUSPENDED}>Suspended</option>
                ) : null}
              </Select>
            </div>
            <div>
              <Label htmlFor="serviceReason">Reason</Label>
              <Textarea
                id="serviceReason"
                rows={3}
                value={serviceReason}
                onChange={(event) => setServiceReason(event.target.value)}
                required
              />
            </div>
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(history)}
        title="Status history"
        onClose={() => setHistory(null)}
        className="max-w-xl"
        footer={
          <Button variant="outline" onClick={() => setHistory(null)}>
            Close
          </Button>
        }
      >
        {history ? (
          <Table
            columns={[
              {
                key: 'created_at',
                label: 'When',
                render: (row) => new Date(row.created_at).toLocaleString(),
              },
              {
                key: 'change',
                label: 'Change',
                render: (row) =>
                  `${row.from_status ? CONNECTION_STATUS_LABELS[row.from_status] : 'Created'} → ${CONNECTION_STATUS_LABELS[row.to_status]}`,
              },
              {
                key: 'reason',
                label: 'Reason',
                render: (row) => row.reason || '—',
              },
            ]}
            rows={events}
            empty="No status history recorded for this connection."
          />
        ) : null}
      </Modal>
    </div>
  )
}
