import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { EllipsisVertical } from 'lucide-react'
import { cn } from '../../utils/cn'

export function ActionMenu({ label = 'Actions', items = [] }) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState({ top: 0, right: 0 })
  const buttonRef = useRef(null)
  const menuRef = useRef(null)
  const menuId = useId()
  const visibleItems = items.filter(Boolean)

  function placeMenu() {
    const rect = buttonRef.current?.getBoundingClientRect()
    if (!rect) return
    setCoords({
      top: rect.bottom + 4,
      right: Math.max(8, window.innerWidth - rect.right),
    })
  }

  useEffect(() => {
    if (!open) return undefined
    placeMenu()

    function close() {
      setOpen(false)
    }

    function onPointerDown(event) {
      if (menuRef.current?.contains(event.target) || buttonRef.current?.contains(event.target)) {
        return
      }
      close()
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') close()
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [open])

  if (visibleItems.length === 0) return null

  return (
    <div className="flex justify-end" onClick={(event) => event.stopPropagation()}>
      <button
        ref={buttonRef}
        type="button"
        className="inline-flex size-9 items-center justify-center rounded-lg text-brand-800 hover:bg-brand-50"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <EllipsisVertical className="size-5" aria-hidden="true" />
      </button>
      {open
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              className="fixed z-50 min-w-52 rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
              style={{ top: coords.top, right: coords.right }}
            >
              {visibleItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  className={cn(
                    'flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm font-medium',
                    item.tone === 'danger'
                      ? 'text-rose-700 hover:bg-rose-50'
                      : 'text-brand-950 hover:bg-slate-50',
                    item.disabled && 'pointer-events-none opacity-40',
                  )}
                  onClick={() => {
                    if (item.disabled) return
                    setOpen(false)
                    item.onSelect?.()
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
