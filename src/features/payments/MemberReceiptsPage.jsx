import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Alert } from '../../components/ui/Alert'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import { supabase } from '../../lib/supabase'
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS } from '../../utils/constants'
import { formatPkr } from '../../utils/money'

export function MemberReceiptsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    async function load() {
      const { data, error: loadError } = await supabase
        .from('receipts')
        .select('id, receipt_number, issued_at, payments(amount, kind, method)')
        .order('issued_at', { ascending: false })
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
        title="Your receipts"
        description="Payment receipts issued to your household, including partial collections and advances. Receipt numbers follow R-YYYY-000001."
      />
      {error ? <Alert tone="danger" className="mb-4">{error}</Alert> : null}
      <Card>
        {loading ? (
          <Spinner label="Loading your receipts" />
        ) : (
          <Table
            columns={[
              { key: 'receipt_number', label: 'Receipt number' },
              {
                key: 'kind',
                label: 'Type',
                render: (row) => PAYMENT_KIND_LABELS[row.payments?.kind] || '—',
              },
              {
                key: 'method',
                label: 'Method',
                render: (row) => PAYMENT_METHOD_LABELS[row.payments?.method] || '—',
              },
              {
                key: 'amount',
                label: 'Amount',
                render: (row) => formatPkr(row.payments?.amount),
              },
              {
                key: 'issued_at',
                label: 'Date',
                render: (row) => new Date(row.issued_at).toLocaleString('en-GB'),
              },
            ]}
            rows={rows}
            empty="No receipts have been issued to your account yet."
          />
        )}
      </Card>
    </div>
  )
}
