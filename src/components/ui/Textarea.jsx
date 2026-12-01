import { cn } from '../../utils/cn'

export function Textarea({ className, id, rows = 4, ...props }) {
  return (
    <textarea
      id={id}
      rows={rows}
      className={cn(
        'block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-brand-950',
        'placeholder:text-slate-400',
        'focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/20',
        'disabled:bg-slate-100 disabled:text-slate-500',
        className,
      )}
      {...props}
    />
  )
}
