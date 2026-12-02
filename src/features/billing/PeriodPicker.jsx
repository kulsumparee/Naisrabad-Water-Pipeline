import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { cn } from '../../utils/cn'
import { periodLabel } from '../../utils/money'
import { MONTH_OPTIONS, YEAR_OPTIONS, shiftPeriod } from './monthlyFees'

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LOADED_AT = new Date()
const THIS_YEAR = LOADED_AT.getFullYear()
const THIS_MONTH = LOADED_AT.getMonth() + 1

export function PeriodPicker({
  year,
  month,
  onChange,
  idPrefix,
  className,
  label = 'Billing period',
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const generatedId = useId()
  const prefix = idPrefix || generatedId.replace(/:/g, '')
  const current = { year: String(year), month: String(month) }
  const previous = shiftPeriod(current.year, current.month, -1)
  const following = shiftPeriod(current.year, current.month, 1)
  const atStart = previous.year === current.year && previous.month === current.month
  const atEnd = following.year === current.year && following.month === current.month
  const yearIndex = YEAR_OPTIONS.indexOf(Number(current.year))

  useEffect(() => {
    function onPointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  function move(delta) {
    const next = shiftPeriod(current.year, current.month, delta)
    if (next.year === current.year && next.month === current.month) return
    onChange(next)
  }

  function moveYear(delta) {
    const nextYear = YEAR_OPTIONS[Math.max(0, Math.min(YEAR_OPTIONS.length - 1, yearIndex + delta))]
    if (String(nextYear) === current.year) return
    onChange({ year: String(nextYear), month: current.month })
  }

  function chooseMonth(value) {
    onChange({ year: current.year, month: String(value) })
    setOpen(false)
  }

  return (
    <div ref={rootRef} className={cn('relative w-full sm:w-auto', className)}>
      {label ? (
        <p id={`${prefix}-label`} className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
          {label}
        </p>
      ) : null}
      <div className="flex h-11 items-center overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          className="inline-flex size-11 shrink-0 items-center justify-center text-brand-800 hover:bg-slate-50 disabled:text-slate-300"
          aria-label="Previous month"
          disabled={atStart}
          onClick={() => move(-1)}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          id={`${prefix}-trigger`}
          className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 border-x border-slate-200 px-3 text-sm font-semibold text-brand-950 hover:bg-slate-50 sm:min-w-[13.5rem]"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-labelledby={`${prefix}-label ${prefix}-value`}
          onClick={() => setOpen((value) => !value)}
        >
          <span id={`${prefix}-value`} className="truncate">
            {periodLabel(Number(year), Number(month))}
          </span>
          <ChevronDown
            className={cn('size-4 shrink-0 text-slate-400 transition-transform', open ? 'rotate-180' : '')}
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          className="inline-flex size-11 shrink-0 items-center justify-center text-brand-800 hover:bg-slate-50 disabled:text-slate-300"
          aria-label="Next month"
          disabled={atEnd}
          onClick={() => move(1)}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
      {open ? (
        <div
          role="dialog"
          aria-label="Choose billing month"
          className="absolute right-0 z-30 mt-2 w-full min-w-[16.5rem] rounded-xl border border-slate-200 bg-white p-3 shadow-lg sm:w-72"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-lg text-brand-800 hover:bg-slate-50 disabled:text-slate-300"
              aria-label="Previous year"
              disabled={yearIndex <= 0}
              onClick={() => moveYear(-1)}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <p className="text-sm font-semibold text-brand-950">{current.year}</p>
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-lg text-brand-800 hover:bg-slate-50 disabled:text-slate-300"
              aria-label="Next year"
              disabled={yearIndex >= YEAR_OPTIONS.length - 1}
              onClick={() => moveYear(1)}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {MONTH_OPTIONS.map((option) => {
              const selected = String(option.value) === current.month
              const isNow = Number(option.value) === THIS_MONTH && Number(current.year) === THIS_YEAR
              return (
                <button
                  key={option.value}
                  type="button"
                  className={cn(
                    'rounded-lg px-2 py-2 text-sm font-medium',
                    selected
                      ? 'bg-brand-700 text-white'
                      : 'text-brand-900 hover:bg-slate-100',
                    !selected && isNow ? 'ring-1 ring-inset ring-brand-300' : '',
                  )}
                  onClick={() => chooseMonth(option.value)}
                >
                  {SHORT_MONTHS[Number(option.value) - 1]}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
