/** Thứ tự DMA ở màn Tổng quan: nghi rò rỉ trước, rồi tới DMA có lưu lượng ban đêm tăng nhiều nhất. */

import type { Dma, DmaNight } from "@/api/types"

const ORDER = { leak: 0, insufficient: 1, normal: 2 }

/** Đêm cuối so với mức giữa 7 đêm trước, %. */
export const changeOf = (x: DmaNight | undefined) => {
  const v = x?.nights.at(-1)
  return v == null || !x?.usual ? null : ((v - x.usual) / x.usual) * 100
}

/** Số lớn trước; không có số thì cuối. */
export const desc = (a: number | null | undefined, b: number | null | undefined) =>
  a == null || b == null ? Number(a == null) - Number(b == null) : b - a

export const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "vi", { numeric: true })

export function rankDmas(dmas: Dma[], nights: DmaNight[]): Dma[] {
  const change = new Map(nights.map((x) => [x.dma_id, changeOf(x)]))
  return [...dmas].sort(
    (a, b) =>
      ORDER[a.map_status] - ORDER[b.map_status] || desc(change.get(a.dma_id), change.get(b.dma_id)) || byName(a, b),
  )
}
