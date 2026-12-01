import { cn } from '../../utils/cn'

export function Label({ htmlFor, children, className, optional = false }) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn('mb-1.5 block text-sm font-medium text-brand-900', className)}
    >
      {children}
      {optional ? (
        <span className="ml-1 font-normal text-slate-500">(optional)</span>
      ) : null}
    </label>
  )
}
