import { Info } from 'lucide-react'

export function PhaseBanner({ children }) {
  return (
    <div className="flex gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  )
}
