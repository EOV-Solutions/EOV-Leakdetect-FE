/**
 * Bảng xếp hạng của màn Tổng quan: tên, các cột theo ngày, rồi nhóm số của ngày (đêm) gần nhất.
 * Bấm tiêu đề cột số để sắp xếp (bấm lại thì đảo chiều), bấm một dòng thì mở đối tượng đó. Cao tối đa 7 dòng, còn lại cuộn trong khung.
 */

import { type PointerEvent, type ReactNode, useState } from "react"
import { createPortal } from "react-dom"
import { Icon } from "@/components/Icon"
import { TipRow } from "@/components/SeriesChart"
import { fDate } from "@/core/format"

export interface RankCol<T> {
  key: string
  title: string
  /** Số để xếp; không có thì cột không xếp được. null luôn ở cuối, dù xếp chiều nào. */
  sort?: (r: T) => number | null
  cell: (r: T) => ReactNode
  /** Cột rộng hơn các cột số khác (khoảng a – b). */
  wide?: boolean
  /** hi = cần chú ý, in = trong mức, không có gì. */
  tone?: (r: T) => "hi" | "in" | undefined
}

export function RankTable<T>({
  rows,
  rowKey,
  nameTitle,
  name,
  barsTitle,
  bars,
  group,
  cols,
  sortBy,
  onOpen,
}: {
  /** Đã xếp theo tên: bằng nhau thì giữ thứ tự này. */
  rows: T[]
  rowKey: (r: T) => string
  nameTitle: string
  name: (r: T) => ReactNode
  barsTitle: string
  bars: (r: T) => ReactNode
  group: ReactNode
  cols: RankCol<T>[]
  sortBy: string
  onOpen: (r: T) => void
}) {
  const [sort, setSort] = useState({ key: sortBy, up: false })
  const of = cols.find((c) => c.key === sort.key)?.sort
  const list = of
    ? [...rows].sort((a, b) => {
        const [u, v] = [of(a), of(b)]
        if (u == null || v == null) return Number(u == null) - Number(v == null)
        return sort.up ? u - v : v - u
      })
    : rows
  return (
    <div className="dtbx">
      <table className={`dtb c${cols.length}`}>
        <colgroup>
          <col className="nm" />
          <col className="sp14" />
          {cols.map((c) => (
            <col key={c.key} className={c.wide ? "wd" : undefined} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th className="nm" rowSpan={2}>
              {nameTitle}
            </th>
            <th className="sp14" rowSpan={2}>
              {barsTitle}
            </th>
            <th className="ngh" colSpan={cols.length}>
              {group}
            </th>
          </tr>
          <tr>
            {cols.map((c) => {
              const on = sort.key === c.key
              return c.sort ? (
                <th key={c.key} className="n" aria-sort={on ? (sort.up ? "ascending" : "descending") : "none"}>
                  <button type="button" onClick={() => setSort({ key: c.key, up: on && !sort.up })}>
                    {c.title}
                    {on && <Icon name="chevDown" size={11} strokeWidth={2.4} />}
                  </button>
                </th>
              ) : (
                <th key={c.key} className="n">
                  {c.title}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={rowKey(r)} onClick={() => onOpen(r)}>
              <td className="nm">{name(r)}</td>
              <td className="sp14">{bars(r)}</td>
              {cols.map((c) => (
                <td key={c.key} className={`n ${c.tone?.(r) ?? ""}`}>
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Ngày thứ i trong n ngày, cuối là ngày `last` ("2026-12-16"). */
const dayAt = (last: string, n: number, i: number) => {
  const d = new Date(`${last}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - (n - 1 - i))
  return d.toISOString().slice(0, 10)
}

export interface DayBar {
  /** Chiều cao cột, phần của mức cao nhất (0–1). null, 0: không có cột. */
  height: number | null
  color?: string
  /** Phần của ngày thiếu dữ liệu (0–1): nền xám rộng theo phần đó. */
  gap?: number
  tip: { label: string; value: string; color: string }[]
}

const TIP_W = 250

/** Mỗi ngày một cột, giãn hết bề ngang ô; ngày cuối đậm. Trỏ vào cột nào thì hiện ngày và số của cột đó. */
export function DayBars({
  last,
  bars,
  night,
  color = "var(--acc)",
}: {
  last: string | null
  bars: DayBar[]
  night?: boolean
  color?: string
}) {
  const [at, setAt] = useState<{ i: number; x: number; y: number } | null>(null)
  const move = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.floor(((e.clientX - r.left) / r.width) * bars.length)
    setAt({ i: Math.max(0, Math.min(bars.length - 1, i)), x: e.clientX, y: r.bottom + 8 })
  }
  const on = at && last ? bars[at.i] : undefined
  return (
    <span className="spark" aria-hidden="true" onPointerMove={move} onPointerLeave={() => setAt(null)}>
      {bars.map((b, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: mỗi vị trí là một ngày
        <span key={i} className={at?.i === i ? "on" : undefined}>
          {!!b.gap && <u style={{ width: `${b.gap * 100}%` }} />}
          {!!b.height && (
            <i style={{ height: `${Math.max(6, b.height * 100)}%`, "--c": b.color ?? color } as React.CSSProperties} />
          )}
        </span>
      ))}
      {at &&
        on &&
        last &&
        createPortal(
          <div
            id="ctip"
            style={{ display: "block", top: at.y, left: Math.max(8, Math.min(at.x - 40, window.innerWidth - TIP_W)) }}
          >
            <h5>
              {night ? "Đêm" : "Ngày"} {fDate(dayAt(last, bars.length, at.i))}
            </h5>
            {on.tip.map((t) => (
              <TipRow key={t.label} {...t} />
            ))}
          </div>,
          document.body,
        )}
    </span>
  )
}
