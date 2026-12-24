/** Bảng "Lưu lượng ban đêm các DMA": đêm gần nhất so với khoảng bình thường của AI. */

import { useNavigate } from "@tanstack/react-router"
import { useDmaNights, useDmas } from "@/api/queries"
import type { Dma, DmaNight, DmaNights } from "@/api/types"
import { Card, Empty, QueryState } from "@/components/ui"
import { f2, fDate, fSigned, round2 } from "@/core/format"
import { CHART_LEGEND, NETWORK } from "@/core/labels"
import { byName, DmaName } from "./DmaName"
import { DayBars, RankTable } from "./RankTable"

/** Phần nằm ngoài khoảng bình thường, m³/h, tính trên số đã làm tròn như khi hiện: trên mức cao nhất thì dương, dưới mức thấp nhất thì âm. */
function overOf(v: number | null, x: DmaNight | undefined) {
  if (v == null || x?.upper == null || x.lower == null) return null
  const [a, lo, up] = [round2(v), round2(x.lower), round2(x.upper)]
  return round2(a > up ? a - up : a < lo ? a - lo : 0)
}

export function NightsCard() {
  const nights = useDmaNights()
  const dmas = useDmas()
  return (
    <Card title={NETWORK.nights}>
      <QueryState q={dmas}>
        {(l) => (l.length ? <QueryState q={nights}>{(n) => <NightsTable dmas={l} data={n} />}</QueryState> : <Empty />)}
      </QueryState>
    </Card>
  )
}

function NightsTable({ dmas, data }: { dmas: Dma[]; data: DmaNights }) {
  const nav = useNavigate()
  const of = new Map(data.dmas.map((x) => [x.dma_id, x]))
  const rows = [...dmas].sort(byName).map((d) => {
    const x = of.get(d.dma_id)
    const nights = x?.nights ?? []
    const night = nights.at(-1) ?? null
    return { d, x, nights, top: Math.max(0.01, ...nights.map((v) => v ?? 0)), night, over: overOf(night, x) }
  })
  return (
    <RankTable
      rows={rows}
      rowKey={(r) => r.d.dma_id}
      nameTitle="DMA"
      name={(r) => <DmaName d={r.d} search={{ dma: r.d.dma_id }} />}
      barsTitle={NETWORK.recent}
      bars={(r) => (
        <DayBars
          night
          last={data.night}
          bars={r.nights.map((v) => ({
            height: v == null ? null : Math.max(0.01, v / r.top),
            tip: [{ label: CHART_LEGEND.night, value: v == null ? "--" : `${f2(v)} m³/h`, color: "var(--acc)" }],
          }))}
        />
      )}
      group={
        <>
          {NETWORK.night}
          {data.night && ` (${fDate(data.night)})`} <small>m³/h</small>
        </>
      }
      sortBy="over"
      cols={[
        { key: "night", title: CHART_LEGEND.value, sort: (r) => r.night, cell: (r) => <b>{f2(r.night)}</b> },
        {
          key: "band",
          title: CHART_LEGEND.band,
          wide: true,
          cell: ({ x }) => (x?.lower != null && x.upper != null ? `${f2(x.lower)} – ${f2(x.upper)}` : "--"),
        },
        {
          key: "over",
          title: NETWORK.over,
          sort: (r) => r.over,
          cell: (r) => <b>{fSigned(r.over)}</b>,
          tone: (r) => (r.over == null ? undefined : r.over > 0 ? "hi" : r.over === 0 ? "in" : undefined),
        },
      ]}
      onOpen={(r) => nav({ to: "/map", search: { dma: r.d.dma_id } })}
    />
  )
}
