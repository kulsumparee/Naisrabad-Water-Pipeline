import { cn } from '../../utils/cn'

export function Input({ className, id, type = 'text', ...props }) {
  return (
    <input
      id={id}
      type={type}
      className={cn(
        'block w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3.5 text-base text-brand-950',
        'placeholder:text-slate-400',
        'focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/20',
        'disabled:bg-slate-100 disabled:text-slate-500',
        className,
      )}
      {...props}
    />
  )
}
