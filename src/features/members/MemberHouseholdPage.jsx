import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Card, CardHeader } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { supabase } from '../../lib/supabase'
import { formatPakistanMobile } from '../../utils/validation'

export function MemberHouseholdPage() {
  const [household, setHousehold] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    async function load() {
      const { data, error: loadError } = await supabase
        .from('members')
        .select('id, member_code, full_name, phone, address, is_active, areas(name)')
        .limit(1)
        .maybeSingle()

      if (!mounted) return
      if (loadError) {
        setError(loadError.message)
        setHousehold(null)
      } else {
        setHousehold(data)
      }
      setLoading(false)
    }

    load()
    return () => {
      mounted = false
    }
  }, [])

  return (
    <div>
      <PageHeader
        title="Your household"
        description="This is the household record linked to your login. CNIC is held by the committee and is not shown here. Ask the committee if a name, phone or address needs updating."
      />

      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}

      <Card>
        {loading ? (
          <Spinner label="Loading your household" />
        ) : !household ? (
          <p className="text-sm text-slate-600">
            No household record is linked to this login yet. The water committee must register the member and attach this email.
          </p>
        ) : (
          <>
            <CardHeader
              title={household.full_name}
              description={`Member code ${household.member_code}`}
              action={
                <Badge tone={household.is_active ? 'success' : 'danger'}>
                  {household.is_active ? 'Active' : 'Inactive'}
                </Badge>
              }
            />
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Village area</dt>
                <dd className="mt-1 text-sm text-brand-950">{household.areas?.name || 'Not assigned yet'}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Mobile</dt>
                <dd className="mt-1 text-sm text-brand-950">{formatPakistanMobile(household.phone)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Address</dt>
                <dd className="mt-1 text-sm text-brand-950">{household.address}</dd>
              </div>
            </dl>
          </>
        )}
      </Card>
    </div>
  )
}
