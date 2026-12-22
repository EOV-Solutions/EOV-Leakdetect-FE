/**
 * Bảng (thẻ table của demo). Cột số căn phải bằng num.
 *
 *   <DataTable rows={logs} rowKey={(o) => o.op_log_id} onRowClick={open}
 *     columns={[{ key: "type", title: "Loại", render: (o) => <OpTypeLabel type={o.op_type} /> }, …]} />
 */

import type { ReactNode } from "react"
import { Empty } from "./ui"

export interface Column<T> {
  key: string
  title: ReactNode
  render: (row: T) => ReactNode
  num?: boolean
  className?: string
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  rowClassName,
  empty = "Không có",
  className,
  maxHeight,
}: {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  rowClassName?: (row: T) => string
  empty?: ReactNode
  className?: string
  /** Cuộn trong khung cao này, dòng tiêu đề đứng yên. */
  maxHeight?: number
}) {
  if (!rows.length) return <Empty>{empty}</Empty>
  return (
    <div
      className={maxHeight ? "tscroll" : undefined}
      style={maxHeight ? { overflow: "auto", maxHeight } : { overflowX: "auto" }}
    >
      <table className={className}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.num ? "n" : undefined}>
                {c.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={rowKey(r)}
              className={[onRowClick ? "click" : "", rowClassName?.(r) ?? ""].join(" ").trim() || undefined}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
            >
              {columns.map((c) => (
                <td key={c.key} className={[c.num ? "n" : "", c.className ?? ""].join(" ").trim() || undefined}>
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
