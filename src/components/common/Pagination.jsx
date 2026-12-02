import { Button } from '../ui/Button'
import { cn } from '../../utils/cn'

export function Pagination({ page, pageCount, onPageChange, className }) {
  if (pageCount <= 1) return null

  return (
    <div className={cn('mt-4 flex items-center justify-between gap-3', className)}>
      <p className="text-sm text-slate-600">
        Page {page} of {pageCount}
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
