import { cn } from '../../utils/cn'

export function Card({ children, className, as: Component = 'section', ...props }) {
  return (
    <Component
      className={cn('rounded-xl border border-slate-200 bg-white p-5 shadow-sm', className)}
      {...props}
    >
      {children}
    </Component>
  )
}

export function CardHeader({ title, description, action, className }) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-start justify-between gap-3', className)}>
      <div>
        {title ? <h2 className="text-lg font-semibold text-brand-900">{title}</h2> : null}
        {description ? <p className="mt-1 text-sm text-slate-600">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}
