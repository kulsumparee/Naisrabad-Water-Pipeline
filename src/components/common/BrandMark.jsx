import { cn } from '../../utils/cn'
import { APP_LOCATION, APP_NAME } from '../../utils/constants'

export function BrandMark({ compact = false, inverted = false, className }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span
        className={cn(
          'inline-flex size-10 items-center justify-center rounded-xl',
          inverted ? 'bg-white/15 text-white' : 'bg-brand-700 text-white',
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none">
          <path
            d="M12 3c3.4 4.1 5.7 7.1 5.7 9.8a5.7 5.7 0 1 1-11.4 0C6.3 10.1 8.6 7.1 12 3Z"
            fill="currentColor"
            className={inverted ? 'text-accent-300' : 'text-accent-300'}
          />
          <path
            d="M12 7.2c2.2 2.6 3.7 4.5 3.7 6.2a3.7 3.7 0 1 1-7.4 0c0-1.7 1.5-3.6 3.7-6.2Z"
            fill="currentColor"
            className={inverted ? 'text-white' : 'text-white'}
          />
        </svg>
      </span>
      {compact ? (
        <span className={cn('text-sm font-semibold', inverted ? 'text-white' : 'text-brand-900')}>
          {APP_NAME}
        </span>
      ) : (
        <span className="min-w-0">
          <span
            className={cn(
              'block truncate text-sm font-semibold leading-tight',
              inverted ? 'text-white' : 'text-brand-900',
            )}
          >
            {APP_NAME}
          </span>
          <span
            className={cn(
              'block truncate text-xs',
              inverted ? 'text-brand-100' : 'text-slate-500',
            )}
          >
            {APP_LOCATION}
          </span>
        </span>
      )}
    </div>
  )
}
