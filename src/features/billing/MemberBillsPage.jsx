import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { supabase } from '../../lib/supabase'
import {
  BILL_STATUS_LABELS,
  BILL_STATUS_TONES,
  CONNECTION_CATEGORY_LABELS,
} from '../../utils/constants'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'

export function MemberBillsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    async function load() {
      await supabase.rpc('refresh_overdue_bills')
      const { data, error: loadError } = await supabase
        .from('bills')
        .select(
          'id, period_year, period_month, category, amount_due, late_fee, amount_paid, due_date, status, connections(connection_code)',
        )
        .order('period_year', { ascending: false })
        .order('period_month', { ascending: false })
      if (!mounted) return
      if (loadError) {
        setError(loadError.message)
        setRows([])
      } else {
        setRows(data || [])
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
        title="Your bills"
        description="Monthly bills for your connections only. Amounts follow the committee’s fee structure at the time each bill was issued."
      />
      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      <Card>
        {loading ? (
          <Spinner label="Loading your bills" />
        ) : (
          <Table
            columns={[
              {
                key: 'period',
                label: 'Period',
                render: (row) => periodLabel(row.period_year, row.period_month),
              },
              {
                key: 'connection',
                label: 'Connection',
                render: (row) => row.connections?.connection_code || '—',
              },
              {
                key: 'category',
                label: 'Category',
                render: (row) => CONNECTION_CATEGORY_LABELS[row.category],
              },
              {
                key: 'amount',
                label: 'Amount due',
                render: (row) => formatPkr(Number(row.amount_due) + Number(row.late_fee || 0)),
              },
              {
                key: 'remaining',
                label: 'Remaining',
                render: (row) => formatPkr(remainingBalance(row)),
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <Badge tone={BILL_STATUS_TONES[row.status] || 'neutral'}>
                    {BILL_STATUS_LABELS[row.status]}
                  </Badge>
                ),
              },
            ]}
            rows={rows}
            empty="No bills have been issued to your account yet."
          />
        )}
      </Card>
    </div>
  )
}
