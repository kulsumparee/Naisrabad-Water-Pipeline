import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import { Table } from '../../components/ui/Table'
import {
  BILL_STATUS_TONES,
  CONNECTION_CATEGORY_LABELS,
  CONNECTION_STATUS_LABELS,
  FEE_STATUS_LABELS,
} from '../../utils/constants'
import { formatDate } from '../../utils/datetime'
import { formatPkr, periodLabel, remainingBalance } from '../../utils/money'
import { formatPakistanMobile } from '../../utils/validation'
import { collectionReceipts, isOpenBillStatus, latestCollection } from './monthlyFees'

export function MemberFeeProfile({ member, bills, loading, onRecord }) {
  if (loading) return <Spinner label="Loading payment history" />
  if (!member) return <p className="text-sm text-slate-600">Member record was not found.</p>

  const paidTotal = bills.reduce((sum, bill) => sum + Number(bill.amount_paid || 0), 0)
  const outstandingTotal = bills.reduce((sum, bill) => sum + remainingBalance(bill), 0)
  const unpaidMonths = bills.filter((bill) => isOpenBillStatus(bill.status)).length
  const lastPayment = bills
    .map((bill) => latestCollection(bill))
    .filter(Boolean)
    .sort((left, right) => new Date(right.collectedAt) - new Date(left.collectedAt))[0]
  const connections = []
  bills.forEach((bill) => {
    if (bill.connections && !connections.some((row) => row.id === bill.connections.id)) {
      connections.push(bill.connections)
    }
  })
  const openBills = bills.filter((bill) => isOpenBillStatus(bill.status))

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title={member.full_name} description={`${member.member_code} · CNIC is not shown here.`} />
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Mobile</dt>
            <dd className="font-medium text-brand-950">{formatPakistanMobile(member.phone)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Village area</dt>
            <dd className="font-medium text-brand-950">{member.areas?.name || '—'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-slate-500">Address</dt>
            <dd className="font-medium text-brand-950">{member.address}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Household status</dt>
            <dd className="font-medium text-brand-950">{member.is_active ? 'Active member' : 'Inactive member'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Last payment</dt>
            <dd className="font-medium text-brand-950">{lastPayment ? formatDate(lastPayment.collectedAt) : 'None yet'}</dd>
          </div>
        </dl>
      </Card>

      {connections.length > 0 ? (
        <Card>
          <CardHeader title="Connections" description="Approved water connections for this household." />
          <ul className="space-y-2 text-sm">
            {connections.map((connection) => (
              <li key={connection.id} className="flex flex-wrap gap-x-3 gap-y-1">
                <span className="font-medium text-brand-950">{connection.connection_code || 'Application'}</span>
                <span>{CONNECTION_CATEGORY_LABELS[connection.category]}</span>
                <span>{connection.areas?.name || '—'}</span>
                <span>{CONNECTION_STATUS_LABELS[connection.status]}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-sm text-slate-500">Total paid</p>
          <p className="mt-1 text-lg font-semibold text-brand-950">{formatPkr(paidTotal)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-slate-500">Total outstanding</p>
          <p className="mt-1 text-lg font-semibold text-brand-950">{formatPkr(outstandingTotal)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-slate-500">Unpaid months</p>
          <p className="mt-1 text-lg font-semibold text-brand-950">{unpaidMonths}</p>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Monthly payment history"
          description="Each row is one billing month. Paying one month never marks another month as paid."
          action={
            openBills.length > 0 && onRecord ? (
              <Button size="sm" onClick={() => onRecord(openBills)}>
                Record payment
              </Button>
            ) : null
          }
        />
        <Table
          columns={[
            {
              key: 'period',
              label: 'Month',
              render: (row) => periodLabel(row.period_year, row.period_month),
            },
            {
              key: 'fee',
              label: 'Fee',
              render: (row) => formatPkr(Number(row.amount_due) + Number(row.late_fee || 0)),
            },
            {
              key: 'paid',
              label: 'Amount paid',
              render: (row) => formatPkr(row.amount_paid),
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
                  {row.status === 'overdue' ? 'Unpaid (overdue)' : FEE_STATUS_LABELS[row.status]}
                </Badge>
              ),
            },
            {
              key: 'date',
              label: 'Payment date',
              render: (row) => {
                const latest = latestCollection(row)
                return latest ? formatDate(latest.collectedAt) : '—'
              },
            },
            {
              key: 'receipt',
              label: 'Receipt',
              render: (row) => collectionReceipts(row).map((item) => item.receiptNumber).join(', ') || '—',
            },
          ]}
          rows={bills}
          empty="No monthly bills have been generated for this household yet."
        />
      </Card>
    </div>
  )
}
