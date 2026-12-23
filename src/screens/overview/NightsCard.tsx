/** Bảng lưu lượng ban đêm của mọi DMA. Bấm tiêu đề hai cột số để sắp xếp (bấm lại thì đảo chiều), bấm một dòng thì mở DMA ở Bản đồ. Cao tối đa 7 DMA, còn lại cuộn trong khung. */

import { Link, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { useDmaNights, useDmas, useMapGeo } from "@/api/queries"
import type { Dma, DmaNight } from "@/api/types"
import { DmaThumb } from "@/components/DmaThumb"
import { Icon } from "@/components/Icon"
import { DmaStatusTag } from "@/components/Tag"
import { Card, Empty, QueryState } from "@/components/ui"
import { f2, fDate, fPct, fSigned, round2 } from "@/core/format"
import { DMA_STATUS, NETWORK } from "@/core/labels"
import { changeOf, rankDmas } from "./rank"

type SortKey = "night" | "change"

/** Lệch m³/h, tính trên số đã làm tròn như khi hiện. */
const deltaOf = (x: DmaNight | undefined) => {
  const v = x?.nights.at(-1)
  return v == null || x?.usual == null ? null : round2(round2(v) - round2(x.usual))
}

export function NightsCard() {
  const nights = useDmaNights()
  const dmas = useDmas()
  return (
    <Card title={NETWORK.nights}>
      <QueryState q={dmas}>
        {(l) =>
          l.length ? (
            <QueryState q={nights}>{(n) => <NightsTable dmas={l} rows={n.dmas} night={n.night} />}</QueryState>
          ) : (
            <Empty />
          )
        }
      </QueryState>
    </Card>
  )
}

function NightsTable({ dmas, rows, night }: { dmas: Dma[]; rows: DmaNight[]; night: string | null }) {
  const geo = useMapGeo().data
  const nav = useNavigate()
  const [sort, setSort] = useState<{ key: SortKey; up: boolean }>({ key: "change", up: false })
  const of = new Map(rows.map((x) => [x.dma_id, x]))
  const list = rankDmas(dmas, rows).map((d) => {
    const x = of.get(d.dma_id)
    return { d, x, night: x?.nights.at(-1) ?? null, change: changeOf(x), delta: deltaOf(x) }
  })
  // DMA không có số luôn ở cuối, dù xếp chiều nào.
  list.sort((a, b) => {
    const [u, v] = [a[sort.key], b[sort.key]]
    if (u == null || v == null) return Number(u == null) - Number(v == null)
    return sort.up ? u - v : v - u
  })
  // Bề dài thanh lệch theo DMA lệch nhiều nhất, trong khoảng 20–100%.
  const scale = Math.min(100, Math.max(20, ...list.map((r) => Math.abs(r.change ?? 0))))
  const head = (key: SortKey, title: string) => {
    const on = sort.key === key
    return (
      <th className="n" aria-sort={on ? (sort.up ? "ascending" : "descending") : "none"}>
        <button type="button" onClick={() => setSort({ key, up: on && !sort.up })}>
          {title}
          {on && <Icon name="chevDown" size={11} strokeWidth={2.4} />}
        </button>
      </th>
    )
  }
  return (
    <div className="dtbx">
      <table className="dtb">
        <thead>
          <tr>
            <th className="nm">DMA</th>
            <th className="sp14">{NETWORK.recent}</th>
            {head("night", night ? `${NETWORK.night} (${fDate(night)})` : NETWORK.night)}
            {head("change", NETWORK.before)}
          </tr>
        </thead>
        <tbody>
          {list.map(({ d, x, night, change, delta }) => (
            <tr key={d.dma_id} onClick={() => nav({ to: "/map", search: { dma: d.dma_id } })}>
              <td className="nm">
                <Link to="/map" search={{ dma: d.dma_id }} className="dn" title={d.name}>
                  <DmaThumb
                    geometry={geo?.dmas.find((g) => g.dma_id === d.dma_id)?.geometry}
                    color={DMA_STATUS[d.map_status].color}
                  />
                  <span>
                    <b>{d.name}</b>
                    <DmaStatusTag status={d.map_status} />
                  </span>
                </Link>
              </td>
              <td className="sp14">
                <Spark values={x?.nights ?? []} />
              </td>
              <td className="n">
                <b>
                  {f2(night)}
                  {night != null && <small>m³/h</small>}
                </b>
              </td>
              <td className="n">
                <span className={`chg${!delta ? "" : delta > 0 ? " up" : " down"}`}>
                  <Diff pct={change} scale={scale} />
                  <b>
                    {fSigned(delta)}
                    {delta != null && <small>m³/h</small>}
                  </b>
                  <b>{fPct(change)}</b>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Thanh lệch từ vạch giữa: tăng sang phải, giảm sang trái. Màu theo .chg. */
function Diff({ pct, scale }: { pct: number | null; scale: number }) {
  const w = pct == null ? 0 : (Math.min(scale, Math.abs(pct)) / scale) * 50
  return (
    <span className="diff" aria-hidden="true">
      {pct != null && w > 0 && <i style={{ left: `${pct > 0 ? 50 : 50 - w}%`, width: `${w}%` }} />}
    </span>
  )
}

/** Mỗi đêm một cột, giãn hết bề ngang ô; đêm cuối đậm; đêm thiếu số để trống. */
function Spark({ values }: { values: (number | null)[] }) {
  const top = Math.max(0.01, ...values.map((v) => v ?? 0))
  return (
    <span className="spark" aria-hidden="true">
      {values.map((v, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: mỗi vị trí là một đêm
        <i key={i} style={{ height: v == null ? 0 : `${Math.max(5, (Math.max(0, v) / top) * 100)}%` }} />
      ))}
    </span>
  )
}
