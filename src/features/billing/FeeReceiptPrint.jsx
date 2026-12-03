import { APP_LOCATION, APP_NAME, PAYMENT_METHOD_LABELS } from '../../utils/constants'
import { formatDateNumeric } from '../../utils/datetime'
import { formatPkr, shortPeriodLabel } from '../../utils/money'

function receiptDate(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) {
    const [year, month, day] = String(value).split('-')
    return `${day}-${month}-${year}`
  }
  return formatDateNumeric(value)
}

function Dash() {
  return <div className="my-1.5 border-t border-dashed border-slate-400" />
}

export function FeeReceiptPrint({ member, lines = [], total = 0, receipts = [], method, collectedOn }) {
  if (!member) return null

  const numbers = receipts.map((item) => item.receipt_number).filter(Boolean)

  return (
    <section id="fee-receipt-print" className="hidden print:block">
      <div className="mx-auto w-[72mm] text-[11px] leading-tight text-brand-950">
        <p className="text-center text-[9px] font-semibold uppercase tracking-wide">{APP_LOCATION}</p>
        <h1 className="mt-0.5 text-center text-[13px] font-semibold">{APP_NAME}</h1>
        <p className="text-center text-[10px] text-slate-600">Fee receipt</p>

        <Dash />

        {numbers.length > 0 ? (
          <p className="text-center font-mono text-[10px]">{numbers.join(', ')}</p>
        ) : null}
        <p className="mt-0.5 text-center text-[10px]">
          {receiptDate(collectedOn)} · {PAYMENT_METHOD_LABELS[method] || 'Cash'}
        </p>
        <p className="mt-1 text-center font-semibold">{member.full_name}</p>
        {member.member_code ? <p className="text-center text-[10px] text-slate-600">{member.member_code}</p> : null}

        <Dash />

        <table className="w-full text-[11px]">
          <tbody>
            {lines.map((line) => (
              <tr key={line.id || `${line.year}-${line.month}`}>
                <td className="py-0.5">{shortPeriodLabel(line.year, line.month)}</td>
                <td className="py-0.5 text-right">{formatPkr(line.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <Dash />

        <p className="flex items-baseline justify-between text-[12px] font-semibold">
          <span>Total</span>
          <span>{formatPkr(total)}</span>
        </p>
        <p className="mt-2 text-center text-[9px] text-slate-600">Thank you</p>
        <p className="mt-1 text-center text-[8px] text-slate-500">Developed By Kulsum Paree</p>
      </div>
    </section>
  )
}
