import { cn } from '../../utils/cn'

export function Spinner({ className, label = 'Loading' }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm text-slate-600', className)}>
      <span
        className="size-4 animate-spin rounded-full border-2 border-slate-200 border-t-brand-700"
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  )
}
