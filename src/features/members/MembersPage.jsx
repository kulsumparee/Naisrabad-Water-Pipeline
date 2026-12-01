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
import { createAccount, registerMember, setMemberStatus } from '../../lib/functions'
import { supabase } from '../../lib/supabase'
import { PAGE_SIZE, ROLE_LABELS, ROLES } from '../../utils/constants'
import {
  formatCnic,
  formatPakistanMobile,
  isCnic,
  isPakistanMobile,
  isValidEmail,
  normalizeCnic,
  normalizePakistanMobile,
} from '../../utils/validation'

const emptyForm = {
  fullName: '',
  phone: '',
  address: '',
  notes: '',
  areaId: '',
  cnic: '',
  email: '',
}

export function MembersPage() {
  const { profile } = useAuth()
  const canSeeCnic = profile?.role === ROLES.SUPER_ADMIN || profile?.role === ROLES.COMMITTEE
  const [rows, setRows] = useState([])
  const [areas, setAreas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [areaFilter, setAreaFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [secret, setSecret] = useState(null)
  const [portalMember, setPortalMember] = useState(null)
  const [portalEmail, setPortalEmail] = useState('')

  const load = useCallback(async () => {
    setError('')
    const [membersResult, areasResult] = await Promise.all([
      supabase
        .from('members')
        .select('id, member_code, full_name, phone, address, notes, area_id, is_active, user_id, areas(name), member_identity(cnic_normalized)')
        .order('created_at', { ascending: false }),
      supabase.from('areas').select('id, name, is_active').order('name'),
    ])

    if (membersResult.error) {
      setError(membersResult.error.message)
      setRows([])
    } else {
      setRows(
        (membersResult.data || []).map((row) => ({
          ...row,
          member_identity: Array.isArray(row.member_identity)
            ? row.member_identity[0] || null
            : row.member_identity,
        })),
      )
    }
    if (areasResult.error) {
      setError(areasResult.error.message)
    } else {
      setAreas(areasResult.data || [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (areaFilter && row.area_id !== areaFilter) return false
      if (statusFilter === 'active' && !row.is_active) return false
      if (statusFilter === 'inactive' && row.is_active) return false
      if (!needle) return true
      const haystack = [
        row.member_code,
        row.full_name,
        row.phone,
        row.address,
        row.areas?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [rows, query, areaFilter, statusFilter])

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
      fullName: row.full_name,
      phone: formatPakistanMobile(row.phone),
      address: row.address,
      notes: row.notes || '',
      areaId: row.area_id || '',
      cnic: row.member_identity?.cnic_normalized
        ? formatCnic(row.member_identity.cnic_normalized)
        : '',
      email: '',
    })
    setOpen(true)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    const fullName = form.fullName.trim()
    const address = form.address.trim()
    const notes = form.notes.trim()
    const phone = normalizePakistanMobile(form.phone)
    const cnicValue = form.cnic.trim()
    if (fullName.length < 2) {
      setError('Enter the member’s full name.')
      return
    }
    if (!isPakistanMobile(form.phone)) {
      setError('Enter a Pakistani mobile number, such as 03XXXXXXXXX.')
      return
    }
    if (address.length < 5) {
      setError('Enter a household address of at least 5 characters.')
      return
    }
    if (cnicValue && !isCnic(cnicValue)) {
      setError('CNIC must be 13 digits.')
      return
    }
    if (!editing && form.email.trim() && !isValidEmail(form.email)) {
      setError('Enter a valid email address for the member portal.')
      return
    }

    setSaving(true)
    try {
      if (editing) {
        const { error: updateError } = await supabase
          .from('members')
          .update({
            full_name: fullName,
            phone,
            address,
            notes: notes || null,
            area_id: form.areaId || null,
          })
          .eq('id', editing.id)
        if (updateError) throw updateError

        if (canSeeCnic) {
          const normalized = cnicValue ? normalizeCnic(cnicValue) : null
          const { error: identityError } = await supabase.from('member_identity').upsert({
            member_id: editing.id,
            cnic_normalized: normalized,
          })
          if (identityError) {
            const duplicate = identityError.message.toLowerCase().includes('duplicate')
            throw new Error(duplicate ? 'A member with this CNIC already exists.' : identityError.message)
          }
        }
      } else {
        const result = await registerMember({
          fullName,
          phone,
          address,
          notes,
          areaId: form.areaId || null,
          cnic: cnicValue || null,
          email: form.email.trim() || null,
        })
        if (result.temporaryPassword) {
          setSecret({
            email: result.email,
            temporaryPassword: result.temporaryPassword,
            memberCode: result.memberCode,
          })
        }
      }
      setOpen(false)
      await load()
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleStatus(row, isActive) {
    setError('')
    try {
      await setMemberStatus({ memberId: row.id, isActive })
      await load()
    } catch (statusError) {
      setError(statusError.message)
    }
  }

  async function handlePortal(event) {
    event.preventDefault()
    setError('')
    if (!isValidEmail(portalEmail)) {
      setError('Enter a valid email address for the member portal.')
      return
    }
    setSaving(true)
    try {
      const result = await createAccount({
        fullName: portalMember.full_name,
        email: portalEmail,
        role: ROLES.MEMBER,
      })
      const { error: linkError } = await supabase
        .from('members')
        .update({ user_id: result.userId })
        .eq('id', portalMember.id)
      if (linkError) throw linkError
      setSecret({
        email: result.email,
        temporaryPassword: result.temporaryPassword,
        memberCode: portalMember.member_code,
      })
      setPortalMember(null)
      setPortalEmail('')
      await load()
    } catch (portalError) {
      setError(portalError.message)
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    { key: 'member_code', label: 'Member code' },
    { key: 'full_name', label: 'Full name' },
    {
      key: 'phone',
      label: 'Mobile number',
      render: (row) => formatPakistanMobile(row.phone),
    },
    {
      key: 'area',
      label: 'Area',
      render: (row) => row.areas?.name || '—',
    },
    ...(canSeeCnic
      ? [
          {
            key: 'cnic',
            label: 'CNIC',
            render: (row) =>
              row.member_identity?.cnic_normalized
                ? formatCnic(row.member_identity.cnic_normalized)
                : '—',
          },
        ]
      : []),
    {
      key: 'portal',
      label: 'Portal',
      render: (row) => (row.user_id ? 'Enabled' : 'Not issued'),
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
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => openEdit(row)}>
            Edit
          </Button>
          {!row.user_id ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setPortalMember(row)
                setPortalEmail('')
              }}
            >
              Portal login
            </Button>
          ) : null}
          <Button
            size="sm"
            variant={row.is_active ? 'danger' : 'secondary'}
            onClick={() => handleStatus(row, !row.is_active)}
          >
            {row.is_active ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Members"
        description="Register households in Nasirabad, issue unique member codes, and optionally create a member-portal login. Cashiers never receive CNIC values from this system."
        actions={<Button onClick={openCreate}>Register member</Button>}
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      {secret ? (
        <Alert tone="warning" title="Temporary portal password — copy it now" className="mb-4">
          <p>
            {secret.email} ({secret.memberCode}, {ROLE_LABELS[ROLES.MEMBER]})
          </p>
          <p className="mt-2 font-mono text-base">{secret.temporaryPassword}</p>
          <p className="mt-2">This value is not stored and will not appear in audit logs.</p>
          <Button className="mt-3" variant="outline" size="sm" onClick={() => setSecret(null)}>
            I have copied it
          </Button>
        </Alert>
      ) : null}

      <Card className="mb-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <Label htmlFor="memberSearch">Search</Label>
            <Input
              id="memberSearch"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Code, name, mobile or area"
            />
          </div>
          <div>
            <Label htmlFor="memberAreaFilter">Area</Label>
            <Select
              id="memberAreaFilter"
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
          <div>
            <Label htmlFor="memberStatusFilter">Status</Label>
            <Select
              id="memberStatusFilter"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
        </div>
      </Card>

      <Card>
        {loading ? (
          <Spinner label="Loading members" />
        ) : (
          <>
            <Table
              columns={columns}
              rows={paged}
              empty="No members match these filters. Register a household to create the first member code."
            />
            <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Modal
        open={open}
        title={editing ? 'Edit member' : 'Register member'}
        onClose={() => setOpen(false)}
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="member-form" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save member' : 'Register member'}
            </Button>
          </>
        }
      >
        <form id="member-form" className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <Label htmlFor="memberName">Full name</Label>
            <Input
              id="memberName"
              value={form.fullName}
              onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="memberPhone">Pakistani mobile number</Label>
            <Input
              id="memberPhone"
              inputMode="tel"
              value={form.phone}
              onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
              placeholder="03XXXXXXXXX"
              required
            />
          </div>
          <div>
            <Label htmlFor="memberAddress">Address</Label>
            <Textarea
              id="memberAddress"
              rows={2}
              value={form.address}
              onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
              required
            />
          </div>
          <div>
            <Label htmlFor="memberArea" optional>
              Village area
            </Label>
            <Select
              id="memberArea"
              value={form.areaId}
              onChange={(event) => setForm((current) => ({ ...current, areaId: event.target.value }))}
            >
              <option value="">Not assigned</option>
              {areas.filter((area) => area.is_active || area.id === form.areaId).map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </Select>
          </div>
          {canSeeCnic ? (
            <div>
              <Label htmlFor="memberCnic" optional>
                CNIC
              </Label>
              <Input
                id="memberCnic"
                value={form.cnic}
                onChange={(event) => setForm((current) => ({ ...current, cnic: event.target.value }))}
                placeholder="XXXXX-XXXXXXX-X"
              />
            </div>
          ) : null}
          {!editing ? (
            <div>
              <Label htmlFor="memberEmail" optional>
                Portal email
              </Label>
              <Input
                id="memberEmail"
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="Leave blank if this household will not use the portal"
              />
            </div>
          ) : null}
          <div>
            <Label htmlFor="memberNotes" optional>
              Notes
            </Label>
            <Textarea
              id="memberNotes"
              rows={3}
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(portalMember)}
        title="Create member portal login"
        onClose={() => setPortalMember(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setPortalMember(null)}>
              Cancel
            </Button>
            <Button type="submit" form="portal-form" disabled={saving}>
              {saving ? 'Creating…' : 'Create login'}
            </Button>
          </>
        }
      >
        <form id="portal-form" className="space-y-4" onSubmit={handlePortal}>
          <p className="text-sm text-slate-600">
            Issue a sign-in for {portalMember?.full_name} ({portalMember?.member_code}). They must
            change the temporary password on first use.
          </p>
          <div>
            <Label htmlFor="portalEmail">Email</Label>
            <Input
              id="portalEmail"
              type="email"
              value={portalEmail}
              onChange={(event) => setPortalEmail(event.target.value)}
              required
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}
