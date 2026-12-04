import { Card } from '../ui/Card'
import { cn } from '../../utils/cn'

export function StatCard({ label, value, hint, icon: Icon, onClick, active = false }) {
  const clickable = typeof onClick === 'function'

  return (
    <Card
      as={clickable ? 'button' : 'section'}
      type={clickable ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={clickable ? active : undefined}
      className={cn(
        'p-4 text-left',
        clickable ? 'w-full cursor-pointer transition-colors hover:border-brand-300' : '',
        active ? 'border-brand-400 ring-2 ring-brand-700/15' : '',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-brand-950">{value}</p>
          {hint ? <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p> : null}
        </div>
        {Icon ? (
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-100">
            <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
        ) : null}
      </div>
    </Card>
  )
}
