/** Bảng "Áp lực các đồng hồ tổng": áp lực thấp nhất mỗi ngày và thời gian thấp hơn khoảng bình thường của AI. */

import { Link, useNavigate } from "@tanstack/react-router"
import { useDmas, useMeterPressure, useMeters } from "@/api/queries"
import type { Dma, Meter, MeterPressureDays, NetworkPressureDays } from "@/api/types"
import { Card, Empty, QueryState } from "@/components/ui"
import { f2, fDate, fTime } from "@/core/format"
import { CHART_LEGEND, METER_STATUS, NETWORK } from "@/core/labels"
import { meterStatus } from "../map/parts"
import { minutes } from "./DaysCard"
import { byName, DotName } from "./DmaName"
import { DayBars, RankTable } from "./RankTable"

export function PressureCard() {
  const q = useMeterPressure()
  const meters = useMeters().data
  const dmas = useDmas().data
  return (
    <Card title={NETWORK.pressures}>
      <QueryState q={q}>
        {(x) => (x.meters.length ? <PressureTable data={x} meters={meters} dmas={dmas} /> : <Empty />)}
      </QueryState>
    </Card>
  )
}

const open = (x: MeterPressureDays) => ({ meter: x.meter_code, tab: "pressure" }) as const

function PressureTable({ data, meters, dmas }: { data: NetworkPressureDays; meters?: Meter[]; dmas?: Dma[] }) {
  const nav = useNavigate()
  return (
    <RankTable
      rows={[...data.meters].sort(byName)}
      rowKey={(x) => x.meter_code}
      nameTitle="Đồng hồ tổng"
      name={(x) => {
        const status = meterStatus(
          meters?.find((m) => m.meter_code === x.meter_code),
          dmas,
        )
        return (
          <Link to="/map" search={open(x)} className="dn" title={x.name}>
            <DotName name={x.name} status={METER_STATUS[status]} />
          </Link>
        )
      }}
      barsTitle={`${NETWORK.lowest} ${NETWORK.recentDays}`}
      bars={(x) => {
        const top = Math.max(0.01, ...x.lowest.map((v) => v ?? 0))
        return (
          <DayBars
            last={data.day}
            color="var(--c-p)"
            bars={x.lowest.map((v, i) => ({
              height: v == null ? null : Math.max(0.01, v / top),
              color: x.below[i] ? "var(--red)" : undefined,
              tip: [
                { label: NETWORK.lowest, value: v == null ? "--" : `${f2(v)} m`, color: "var(--c-p)" },
                { label: NETWORK.below, value: minutes(x.below[i]), color: "var(--red)" },
              ],
            }))}
          />
        )
      }}
      group={
        <>
          {NETWORK.day}
          {data.day && ` (${fDate(data.day)})`}
        </>
      }
      sortBy="below"
      cols={[
        {
          key: "lowest",
          title: `${NETWORK.lowest} (m)`,
          sort: (x) => x.lowest.at(-1) ?? null,
          cell: (x) => (
            <>
              <b>{f2(x.lowest.at(-1))}</b>
              {x.lowest_at && <small>{fTime(x.lowest_at)}</small>}
            </>
          ),
        },
        {
          key: "band",
          title: CHART_LEGEND.band,
          wide: true,
          cell: (x) => (x.lower != null && x.upper != null ? `${f2(x.lower)} – ${f2(x.upper)}` : "--"),
        },
        {
          key: "below",
          title: NETWORK.below,
          sort: (x) => x.below.at(-1) ?? null,
          cell: (x) => <b>{minutes(x.below.at(-1))}</b>,
          tone: (x) => (x.below.at(-1) ? "hi" : x.below.at(-1) === 0 ? "in" : undefined),
        },
      ]}
      onOpen={(x) => nav({ to: "/map", search: open(x) })}
    />
  )
}
