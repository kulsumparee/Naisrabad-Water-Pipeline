import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { ActionMenu } from '../../components/ui/ActionMenu'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Label } from '../../components/ui/Label'
import { Modal } from '../../components/ui/Modal'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { Textarea } from '../../components/ui/Textarea'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/useAuth'

const emptyForm = { name: '', description: '' }

export function AreasPage() {
  const { profile } = useAuth()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setError('')
    const { data, error: loadError } = await supabase
      .from('areas')
      .select('id, name, description, is_active, created_at')
      .order('name')

    if (loadError) {
      setError(loadError.message)
      setRows([])
    } else {
      setRows(data || [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setOpen(true)
  }

  function openEdit(row) {
    setEditing(row)
    setForm({
      name: row.name,
      description: row.description || '',
    })
    setOpen(true)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    const name = form.name.trim()
    const description = form.description.trim()
    if (name.length < 2) {
      setError('Enter an area name of at least 2 characters.')
      return
    }

    setSaving(true)
    try {
      if (editing) {
        const { error: updateError } = await supabase
          .from('areas')
          .update({
            name,
            description: description || null,
          })
          .eq('id', editing.id)
        if (updateError) throw updateError
      } else {
        const { error: insertError } = await supabase.from('areas').insert({
          name,
          description: description || null,
          is_active: true,
          created_by: profile.id,
        })
        if (insertError) throw insertError
      }
      setOpen(false)
      await load()
    } catch (submitError) {
      const duplicate = String(submitError.message || '').toLowerCase().includes('duplicate')
      setError(duplicate ? 'An area with this name already exists.' : submitError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleStatus(row, isActive) {
    setError('')
    const { error: updateError } = await supabase
      .from('areas')
      .update({ is_active: isActive })
      .eq('id', row.id)
    if (updateError) {
      setError(updateError.message)
      return
    }
    await load()
  }

  const columns = [
    { key: 'name', label: 'Area name' },
    {
      key: 'description',
      label: 'Description',
      render: (row) => row.description || '—',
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
          label={`Actions for ${row.name}`}
          items={[
            { label: 'Edit', onSelect: () => openEdit(row) },
            {
              label: row.is_active ? 'Deactivate' : 'Activate',
              tone: row.is_active ? 'danger' : undefined,
              onSelect: () => handleStatus(row, !row.is_active),
            },
          ]}
        />
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Village areas"
        description="Name the parts of Nasirabad used for connections and later water schedules. Inactive areas stay on existing connections but cannot be assigned to new approvals."
        actions={<Button onClick={openCreate}>Create area</Button>}
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card>
        {loading ? (
          <Spinner label="Loading village areas" />
        ) : (
          <Table
            columns={columns}
            rows={rows}
            empty="No village areas yet. Create the first area, such as a neighbourhood or lane."
          />
        )}
      </Card>

      <Modal
        open={open}
        title={editing ? 'Edit village area' : 'Create village area'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="area-form" disabled={saving}>
              {saving ? 'Saving…' : 'Save area'}
            </Button>
          </>
        }
      >
        <form id="area-form" className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <Label htmlFor="areaName">Area name</Label>
            <Input
              id="areaName"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="areaDescription" optional>
              Description
            </Label>
            <Textarea
              id="areaDescription"
              rows={3}
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}
