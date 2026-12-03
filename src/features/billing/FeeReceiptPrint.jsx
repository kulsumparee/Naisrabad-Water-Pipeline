import { APP_FULL_NAME, APP_LOCATION, PAYMENT_METHOD_LABELS } from '../../utils/constants'
import { formatDateNumeric } from '../../utils/datetime'
import { formatPkr, periodLabel } from '../../utils/money'

export function FeeReceiptPrint({ member, lines = [], total = 0, receipts = [], method, collectedOn }) {
  if (!member) return null

  return (
    <section id="fee-receipt-print" className="hidden print:block">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{APP_LOCATION}</p>
      <h1 className="mt-1 text-2xl font-semibold text-brand-950">{APP_FULL_NAME}</h1>
      <p className="mt-1 text-sm text-slate-600">Fee receipt</p>

      <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
        <div>
          <dt className="text-slate-500">Member</dt>
          <dd className="font-medium text-brand-950">{member.full_name}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Member code</dt>
          <dd className="font-medium text-brand-950">{member.member_code || '—'}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Date</dt>
          <dd className="font-medium text-brand-950">{formatDateNumeric(collectedOn)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Paid by</dt>
          <dd className="font-medium text-brand-950">{PAYMENT_METHOD_LABELS[method] || 'Cash'}</dd>
        </div>
      </dl>

      {receipts.length > 0 ? (
        <p className="mt-4 font-mono text-sm text-brand-950">
          {receipts.map((item) => item.receipt_number).filter(Boolean).join(', ')}
        </p>
      ) : null}

      <table className="mt-6 w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-300">
            <th className="py-2 font-medium">Month</th>
            <th className="py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id || `${line.year}-${line.month}`} className="border-b border-slate-200">
              <td className="py-2">{periodLabel(line.year, line.month)}</td>
              <td className="py-2 text-right">{formatPkr(line.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th className="py-3 text-left font-semibold">Total</th>
            <th className="py-3 text-right font-semibold">{formatPkr(total)}</th>
          </tr>
        </tfoot>
      </table>

      <p className="mt-10 text-sm text-slate-600">Thank you. Keep this receipt for your records.</p>
    </section>
  )
}
