/** Bảng "Thời gian bất thường các DMA": mỗi ngày bao lâu lưu lượng có điểm bất thường (AI đánh dấu), bao lâu thiếu dữ liệu. */

import { useNavigate } from "@tanstack/react-router"
import { useDmaDays, useDmas } from "@/api/queries"
import type { Dma, NetworkDmaDays } from "@/api/types"
import { Card, Empty, QueryState } from "@/components/ui"
import { fDate, fMinutes } from "@/core/format"
import { NETWORK } from "@/core/labels"
import { byName, DmaName } from "./DmaName"
import { DayBars, RankTable } from "./RankTable"

export const minutes = (v: number | null | undefined) => (v == null ? "--" : fMinutes(v))

export function DaysCard() {
  const days = useDmaDays()
  const dmas = useDmas()
  return (
    <Card title={NETWORK.days}>
      <QueryState q={dmas}>
        {(l) => (l.length ? <QueryState q={days}>{(x) => <DaysTable dmas={l} data={x} />}</QueryState> : <Empty />)}
      </QueryState>
    </Card>
  )
}

function DaysTable({ dmas, data }: { dmas: Dma[]; data: NetworkDmaDays }) {
  const nav = useNavigate()
  const of = new Map(data.dmas.map((x) => [x.dma_id, x]))
  const rows = [...dmas].sort(byName).map((d) => {
    const { abnormal = [], missing = [] } = of.get(d.dma_id) ?? {}
    return { d, abnormal, missing, bad: abnormal.at(-1) ?? null, gone: missing.at(-1) ?? null }
  })
  // Một thang chung cho mọi DMA: cột cao hơn là lâu hơn.
  const top = Math.max(60, ...rows.flatMap((r) => r.abnormal.map((v) => v ?? 0)))
  const open = (d: Dma) => ({ dma: d.dma_id, tab: "flow" }) as const
  return (
    <RankTable
      rows={rows}
      rowKey={(r) => r.d.dma_id}
      nameTitle="DMA"
      name={(r) => <DmaName d={r.d} search={open(r.d)} />}
      barsTitle={NETWORK.recentDays}
      bars={(r) => (
        <DayBars
          last={data.day}
          color="var(--red)"
          bars={r.abnormal.map((v, i) => ({
            height: v && v / top,
            gap: (r.missing[i] ?? 0) / 1440,
            tip: [
              { label: NETWORK.abnormal, value: minutes(v), color: "var(--red)" },
              { label: NETWORK.missing, value: minutes(r.missing[i]), color: "var(--gap)" },
            ],
          }))}
        />
      )}
      group={
        <>
          {NETWORK.day}
          {data.day && ` (${fDate(data.day)})`}
        </>
      }
      sortBy="bad"
      cols={[
        {
          key: "bad",
          title: NETWORK.abnormal,
          sort: (r) => r.bad,
          cell: (r) => <b>{minutes(r.bad)}</b>,
          tone: (r) => (r.bad ? "hi" : r.bad === 0 ? "in" : undefined),
        },
        {
          key: "gone",
          title: NETWORK.missing,
          sort: (r) => r.gone,
          cell: (r) => <b>{minutes(r.gone)}</b>,
          tone: (r) => (r.gone === 0 ? "in" : undefined),
        },
      ]}
      onOpen={(r) => nav({ to: "/map", search: open(r.d) })}
    />
  )
}
