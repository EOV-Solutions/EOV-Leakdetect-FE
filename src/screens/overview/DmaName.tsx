/** Ô tên trong các bảng ở màn Tổng quan: chấm màu trạng thái trước tên. */

import { Link } from "@tanstack/react-router"
import type { CSSProperties } from "react"
import type { Dma } from "@/api/types"
import { DMA_STATUS } from "@/core/labels"
import type { MapSearch } from "@/core/search"

export const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "vi", { numeric: true })

/** Tên có chấm màu trạng thái đứng trước, cùng màu với ba ô đầu màn. */
export const DotName = ({ name, status }: { name: string; status: { label: string; color: string } }) => (
  <span className="dl" style={{ "--c": status.color } as CSSProperties}>
    <i role="img" aria-label={status.label} title={status.label} />
    <b>{name}</b>
  </span>
)

export function DmaName({ d, search }: { d: Dma; search: MapSearch }) {
  return (
    <Link to="/map" search={search} className="dn" title={d.name}>
      <DotName name={d.name} status={DMA_STATUS[d.map_status]} />
    </Link>
  )
}
