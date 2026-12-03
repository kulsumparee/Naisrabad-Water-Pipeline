import { cn } from '../../utils/cn'

export function StatCard({ label, value, hint, icon: Icon, onClick, active = false }) {
  const clickable = typeof onClick === 'function'
  const Component = clickable ? 'button' : 'section'

  return (
    <Component
      type={clickable ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={clickable ? active : undefined}
      className={cn(
        'rounded-xl border p-4 text-left shadow-sm',
        clickable ? 'w-full cursor-pointer transition-colors' : '',
        active
          ? 'border-brand-700 bg-brand-50'
          : 'border-slate-200 bg-white hover:border-brand-300',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-brand-950">{value}</p>
          {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
        </div>
        {Icon ? (
          <span
            className={cn(
              'inline-flex size-10 items-center justify-center rounded-lg',
              active ? 'bg-brand-700 text-white' : 'bg-brand-50 text-brand-700',
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
          </span>
        ) : null}
      </div>
    </Component>
  )
}
