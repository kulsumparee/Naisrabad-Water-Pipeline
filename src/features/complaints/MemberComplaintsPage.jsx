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
import { supabase } from '../../lib/supabase'
import {
  COMPLAINT_STATUS_LABELS,
  COMPLAINT_STATUS_TONES,
} from '../../utils/constants'
import { formatDateTime } from '../../utils/datetime'

const emptyForm = { subject: '', body: '', connectionId: '' }

export function MemberComplaintsPage() {
  const [rows, setRows] = useState([])
  const [connections, setConnections] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [detail, setDetail] = useState(null)

  const load = useCallback(async () => {
    setError('')
    const [complaints, connectionRows] = await Promise.all([
      supabase
        .from('complaints')
        .select('id, complaint_code, subject, body, status, resolution_notes, created_at, connections(connection_code), areas(name)')
        .order('created_at', { ascending: false }),
      supabase.from('connections').select('id, connection_code, status').order('created_at', { ascending: false }),
    ])
    if (complaints.error) {
      setError(complaints.error.message)
      setRows([])
    } else {
      setRows(complaints.data || [])
    }
    if (connectionRows.error) setError(connectionRows.error.message)
    else setConnections(connectionRows.data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const { error: rpcError } = await supabase.rpc('submit_complaint', {
        subject: form.subject.trim(),
        body: form.body.trim(),
        connection_id: form.connectionId || null,
        target_member: null,
      })
      if (rpcError) throw rpcError
      setOpen(false)
      setForm(emptyForm)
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
        title="Your complaints"
        description="Submit a service problem for your household only. The committee updates the status and resolution notes."
        actions={<Button onClick={() => setOpen(true)}>Submit complaint</Button>}
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card>
        {loading ? (
          <Spinner label="Loading your complaints" />
        ) : (
          <Table
            columns={[
              { key: 'complaint_code', label: 'Reference' },
              { key: 'subject', label: 'Subject' },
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
                key: 'created_at',
                label: 'Submitted',
                render: (row) => formatDateTime(row.created_at),
              },
              {
                key: 'actions',
                label: 'Actions',
                render: (row) => (
                  <Button size="sm" variant="outline" onClick={() => setDetail(row)}>
                    View
                  </Button>
                ),
              },
            ]}
            rows={rows}
            empty="You have not submitted any complaints yet."
          />
        )}
      </Card>

      <Modal
        open={open}
        title="Submit complaint"
        onClose={() => setOpen(false)}
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="member-complaint-form" disabled={saving}>
              {saving ? 'Submitting…' : 'Submit complaint'}
            </Button>
          </>
        }
      >
        <form id="member-complaint-form" className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <Label htmlFor="complaintSubject">Subject</Label>
            <Input
              id="complaintSubject"
              value={form.subject}
              onChange={(event) => setForm((current) => ({ ...current, subject: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="complaintBody">What happened</Label>
            <Textarea
              id="complaintBody"
              rows={5}
              value={form.body}
              onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="complaintConnection" optional>
              Related connection
            </Label>
            <Select
              id="complaintConnection"
              value={form.connectionId}
              onChange={(event) => setForm((current) => ({ ...current, connectionId: event.target.value }))}
            >
              <option value="">Whole household</option>
              {connections.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.connection_code || 'Pending application'}
                </option>
              ))}
            </Select>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detail)}
        title={detail ? detail.complaint_code : 'Complaint'}
        onClose={() => setDetail(null)}
        className="max-w-xl"
        footer={
          <Button variant="outline" onClick={() => setDetail(null)}>
            Close
          </Button>
        }
      >
        {detail ? (
          <div className="space-y-3 text-sm">
            <Badge tone={COMPLAINT_STATUS_TONES[detail.status] || 'neutral'}>
              {COMPLAINT_STATUS_LABELS[detail.status]}
            </Badge>
            <p className="font-medium text-brand-900">{detail.subject}</p>
            <p className="whitespace-pre-wrap text-slate-700">{detail.body}</p>
            <p className="text-slate-500">
              {detail.areas?.name || 'No area assigned'}
              {detail.connections?.connection_code ? ` · ${detail.connections.connection_code}` : ''}
            </p>
            <p className="text-slate-500">Submitted {formatDateTime(detail.created_at)}</p>
            {detail.resolution_notes ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Committee note</p>
                <p className="mt-1 whitespace-pre-wrap text-slate-800">{detail.resolution_notes}</p>
              </div>
            ) : (
              <p className="text-slate-500">No committee note yet.</p>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
