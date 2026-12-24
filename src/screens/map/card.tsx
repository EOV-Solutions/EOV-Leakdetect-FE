/** Thẻ biểu đồ dùng chung của khung DMA, khung đồng hồ, màn Cảnh báo. */

import type { ReactNode } from "react"
import { Loading } from "@/components/ui"
import { f1, f2 } from "@/core/format"

/** Thẻ biểu đồ: tên bên trái, chú giải bên phải, biểu đồ bên dưới. */
export function ChartCard({
  title,
  legend,
  stats,
  busy,
  children,
}: {
  title: string
  legend?: ReactNode
  stats?: ReactNode
  /** Đang lấy số của khoảng mới: hình cũ mờ đi. */
  busy?: boolean
  children: ReactNode
}) {
  return (
    <section className={`ccard${busy ? " busy" : ""}`}>
      <header>
        <h4>{title}</h4>
        {legend}
      </header>
      {stats}
      {children}
    </section>
  )
}

/** Hàng số liệu của một biểu đồ. */
export function Stats({ items }: { items: { label: string; value: number | null; unit: string; digits?: 1 | 2 }[] }) {
  return (
    <div className="kstats">
      {items.map((x) => (
        <div key={x.label}>
          <span>{x.label}</span>
          <b>
            {x.value == null ? "--" : x.digits === 1 ? f1(x.value) : f2(x.value)}
            {x.value != null && <small>{x.unit}</small>}
          </b>
        </div>
      ))}
    </div>
  )
}

/** Chỗ của một biểu đồ đang tải lần đầu, giữ sẵn chiều cao để khung không nhảy. */
export function Waiting({ title, height }: { title: string; height: number }) {
  return (
    <ChartCard title={title}>
      <Loading height={height} />
    </ChartCard>
  )
}
