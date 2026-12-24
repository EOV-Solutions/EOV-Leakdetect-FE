/** Hàng số liệu chính: của cả tab (tab), hoặc của một biểu đồ. Số nào cũng kèm lúc hoặc đối tượng của nó. */

import type { CSSProperties } from "react"

export interface Kpi {
  label: string
  value: string
  unit?: string
  /** Lúc, ngày, đồng hồ của số. */
  sub?: string
  /** Tên đồng hồ của số, cạnh số. */
  of?: string
  tone?: "bad"
}

/** `brief` (khung DMA): hai dòng, tiêu đề kèm `sub` trong ngoặc rồi tới số. Khung đồng hồ còn để `sub` ở dòng thứ ba. */
export function PanelKpis({ items, tab, brief }: { items: Kpi[]; tab?: boolean; brief?: boolean }) {
  return (
    <div
      className={`kpis${tab ? " tab" : ""}${brief ? " brief" : ""}`}
      style={{ "--n": items.length, "--k": items.length > 4 ? 3 : items.length } as CSSProperties}
    >
      {items.map((x) => (
        <div key={x.label} className={x.tone}>
          <span>{brief && x.sub ? `${x.label} (${x.sub})` : x.label}</span>
          <b>
            {x.value}
            {x.unit && x.value !== "--" && <small>{x.unit}</small>}
            {x.of && <small className="of">{x.of}</small>}
          </b>
          {!brief && x.sub && <em>{x.sub}</em>}
        </div>
      ))}
    </div>
  )
}
