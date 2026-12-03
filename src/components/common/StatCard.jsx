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
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-brand-950">{value}</p>
          {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
        </div>
        {Icon ? (
          <span className="inline-flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <Icon className="size-5" aria-hidden="true" />
          </span>
        ) : null}
      </div>
    </Card>
  )
}
