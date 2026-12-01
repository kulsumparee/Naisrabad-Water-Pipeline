import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import { cn } from '../../utils/cn'

const tones = {
  info: {
    className: 'border-brand-200 bg-brand-50 text-brand-900',
    icon: Info,
  },
  success: {
    className: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: CheckCircle2,
  },
  warning: {
    className: 'border-amber-200 bg-amber-50 text-amber-900',
    icon: TriangleAlert,
  },
  danger: {
    className: 'border-rose-200 bg-rose-50 text-rose-900',
    icon: AlertCircle,
  },
}

export function Alert({ tone = 'info', title, children, className }) {
  const config = tones[tone]
  const Icon = config.icon

  return (
    <div
      role="status"
      className={cn('flex gap-3 rounded-lg border px-4 py-3 text-sm', config.className, className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && 'mt-1')}>{children}</div> : null}
      </div>
    </div>
  )
}
