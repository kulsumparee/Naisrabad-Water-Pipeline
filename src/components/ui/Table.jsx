import { cn } from '../../utils/cn'

export function Table({ columns, rows, empty, className, onRowClick, isRowSelected }) {
  return (
    <div className={cn('rounded-lg border border-slate-200', className)}>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              {columns.map((column) => (
                <th key={column.key} className={cn('whitespace-nowrap px-4 py-3 font-medium', column.className)}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          {rows.length > 0 ? (
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.map((row) => {
                const selected = isRowSelected ? isRowSelected(row) : false
                return (
                  <tr
                    key={row.id}
                    className={cn(
                      'hover:bg-slate-50',
                      onRowClick && 'cursor-pointer',
                      selected && 'bg-brand-50 hover:bg-brand-50',
                    )}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                  >
                    {columns.map((column) => (
                      <td key={column.key} className={cn('whitespace-nowrap px-4 py-3 text-brand-950', column.className)}>
                        {column.render ? column.render(row) : row[column.key]}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          ) : null}
        </table>
      </div>
      {rows.length === 0 ? (
        <p className="border-t border-slate-100 bg-white px-4 py-8 text-center text-sm text-slate-500">
          {empty || 'No records to display.'}
        </p>
      ) : null}
    </div>
  )
}
