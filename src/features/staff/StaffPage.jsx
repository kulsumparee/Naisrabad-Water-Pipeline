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
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { useAuth } from '../../context/useAuth'
import { createAccount, setAccountStatus, setTemporaryPassword } from '../../lib/functions'
import { supabase } from '../../lib/supabase'
import { CREATABLE_ROLES, ROLE_LABELS, ROLES, STAFF_ROLES } from '../../utils/constants'
import { isValidEmail } from '../../utils/validation'

export function StaffPage() {
  const { profile } = useAuth()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState(ROLES.COMMITTEE)
  const [saving, setSaving] = useState(false)
  const [secret, setSecret] = useState(null)

  const loadStaff = useCallback(async () => {
    setError('')
    const { data, error: loadError } = await supabase
      .from('profiles')
      .select('id, email, full_name, role, is_active, must_change_password, created_at')
      .in('role', STAFF_ROLES)
      .order('created_at', { ascending: false })

    if (loadError) {
      setError(loadError.message)
      setRows([])
    } else {
      setRows(data || [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadStaff()
  }, [loadStaff])

  async function handleCreate(event) {
    event.preventDefault()
    setError('')
    if (fullName.trim().length < 2) {
      setError('Enter the staff member’s full name.')
      return
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.')
      return
    }

    setSaving(true)
    try {
      const result = await createAccount({
        fullName: fullName.trim(),
        email,
        role,
      })
      setSecret({
        email: result.email,
        temporaryPassword: result.temporaryPassword,
        role: result.role,
      })
      setCreateOpen(false)
      setFullName('')
      setEmail('')
      setRole(ROLES.COMMITTEE)
      await loadStaff()
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleStatus(user, isActive) {
    setError('')
    try {
      await setAccountStatus({ userId: user.id, isActive })
      await loadStaff()
    } catch (statusError) {
      setError(statusError.message)
    }
  }

  async function handleTempPassword(user) {
    setError('')
    try {
      const result = await setTemporaryPassword({ userId: user.id })
      setSecret({
        email: user.email,
        temporaryPassword: result.temporaryPassword,
        role: user.role,
      })
    } catch (passwordError) {
      setError(passwordError.message)
    }
  }

  const columns = [
    { key: 'full_name', label: 'Full name' },
    { key: 'email', label: 'Email' },
    {
      key: 'role',
      label: 'Role',
      render: (row) => ROLE_LABELS[row.role],
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <span className="flex flex-wrap gap-1">
          <Badge tone={row.is_active ? 'success' : 'danger'}>
            {row.is_active ? 'Active' : 'Inactive'}
          </Badge>
          {row.must_change_password ? <Badge tone="warning">Password change required</Badge> : null}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      className: 'w-14 text-right',
      render: (row) => {
        const isSelf = row.id === profile.id
        return (
          <ActionMenu
            label={`Actions for ${row.full_name}`}
            items={[
              {
                label: 'Reset app password',
                disabled: isSelf || !row.is_active,
                onSelect: () => handleTempPassword(row),
              },
              {
                label: row.is_active ? 'Deactivate' : 'Activate',
                tone: row.is_active ? 'danger' : undefined,
                disabled: isSelf,
                onSelect: () => handleStatus(row, !row.is_active),
              },
            ]}
          />
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Staff accounts"
        description="Create committee and cashier accounts with temporary passwords. Users cannot change their own role, and the last Super Admin cannot be deactivated."
        actions={<Button onClick={() => setCreateOpen(true)}>Create staff account</Button>}
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      {secret ? (
        <Alert tone="warning" title="Temporary password — copy it now" className="mb-4">
          <p>
            {secret.email} ({ROLE_LABELS[secret.role]})
          </p>
          <p className="mt-2 font-mono text-base">{secret.temporaryPassword}</p>
          <p className="mt-2">This value is not stored and will not appear in audit logs.</p>
          <Button className="mt-3" variant="outline" size="sm" onClick={() => setSecret(null)}>
            I have copied it
          </Button>
        </Alert>
      ) : null}

      <Card>
        {loading ? (
          <Spinner label="Loading staff accounts" />
        ) : (
          <Table
            columns={columns}
            rows={rows}
            empty="No staff accounts yet. Create the first committee or cashier account."
          />
        )}
      </Card>

      <Modal
        open={createOpen}
        title="Create staff account"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-staff-form" disabled={saving}>
              {saving ? 'Creating…' : 'Create account'}
            </Button>
          </>
        }
      >
        <form id="create-staff-form" className="space-y-4" onSubmit={handleCreate}>
          <div>
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" value={fullName} onChange={(event) => setFullName(event.target.value)} required />
          </div>
          <div>
            <Label htmlFor="staffEmail">Email</Label>
            <Input
              id="staffEmail"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="role">Role</Label>
            <Select id="role" value={role} onChange={(event) => setRole(event.target.value)}>
              {CREATABLE_ROLES.filter((value) => value !== ROLES.MEMBER).map((value) => (
                <option key={value} value={value}>
                  {ROLE_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
        </form>
      </Modal>
    </div>
  )
}
