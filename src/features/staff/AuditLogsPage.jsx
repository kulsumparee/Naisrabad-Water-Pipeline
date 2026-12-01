import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { supabase } from '../../lib/supabase'

export function AuditLogsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    supabase
      .from('audit_logs')
      .select('id, actor_id, action, entity_type, entity_id, metadata, created_at')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data, error: loadError }) => {
        if (!active) return
        if (loadError) {
          setError(loadError.message)
          setRows([])
        } else {
          setRows(data || [])
        }
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div>
      <PageHeader
        title="Audit logs"
        description="Security events for account creation, activation and password resets. Passwords, CNIC numbers and phone numbers are redacted."
      />
      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      <Card>
        {loading ? (
          <Spinner label="Loading audit logs" />
        ) : (
          <Table
            columns={[
              {
                key: 'created_at',
                label: 'Time',
                render: (row) => new Date(row.created_at).toLocaleString(),
              },
              { key: 'action', label: 'Action' },
              { key: 'entity_type', label: 'Entity' },
              { key: 'entity_id', label: 'Record' },
              {
                key: 'metadata',
                label: 'Details',
                render: (row) => JSON.stringify(row.metadata || {}),
              },
            ]}
            rows={rows}
            empty="No audit events yet."
          />
        )}
      </Card>
    </div>
  )
}
