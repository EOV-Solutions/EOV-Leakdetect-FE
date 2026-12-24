/**
 * Biểu đồ của một cảnh báo: lưu lượng ban đêm và lưu lượng theo thời gian, của cả DMA hoặc của đồng hồ đang chọn
 * (`meterCode`). Mức bình thường, khoảng bình thường, điểm bất thường là của AI; app chỉ vẽ và đếm.
 */

import { useMemo, useState } from "react"
import { useMeters, useSeries } from "@/api/queries"
import type { AlertDetail, Series, SeriesPoint } from "@/api/types"
import { SeriesChart, SeriesLegend } from "@/components/SeriesChart"
import { Card, Kpis, QueryState, Seg } from "@/components/ui"
import { daysAgo, f2, fDate, fMinutes, fPct, fTimeDate, round2 } from "@/core/format"
import { CHART_LEGEND, CHART_STAT, PERIOD_HEAD, RANGE_LABEL } from "@/core/labels"
import { type MapRangePreset, RANGE_PRESETS } from "@/core/search"
import { MIN15, type Range, RangeFields } from "../map/charts"
import { floorTo, iso, onFrames, useShown } from "../map/grid"

const DAY = 86400e3
const last = (s: Series) => [...s.points].reverse().find((p) => p.value != null)

/** Thời gian nghi rò rỉ (kèm 2 ngày trước đó), N ngày cuối, hoặc khoảng tự chọn. */
type Pick = "leak" | MapRangePreset | { from: string; to: string }

/** Khoảng xem kết thúc ở số đo cuối; cảnh báo đã đóng thì ở lúc đóng. */
function rangeOf(pick: Pick, a: AlertDetail, lastReading: string | null): Omit<Range, "lastMs"> {
  if (typeof pick === "object")
    return { ...pick, fromMs: Date.parse(pick.from), toMs: Date.parse(pick.to), preset: null }
  const ends = [lastReading, a.closed_at].filter((x): x is string => !!x).map((x) => Date.parse(x))
  const toMs = floorTo(ends.length ? Math.min(...ends) : Date.now(), MIN15) + MIN15
  const days = pick === "leak" ? 7 : Number(pick)
  const leak = pick === "leak" && a.leak_started_at ? floorTo(Date.parse(a.leak_started_at), DAY) - 2 * DAY : null
  const fromMs = leak != null && leak < toMs ? leak : toMs - days * DAY
  return { from: iso(fromMs), to: iso(toMs), fromMs, toMs, preset: pick === "leak" ? null : pick }
}

export function AlertCharts({ a, meterCode }: { a: AlertDetail; meterCode: string }) {
  const [pick, setPick] = useState<Pick>("leak")
  const meters = useMeters(a.dma_id)
  // Vùng một đồng hồ: lưu lượng của đồng hồ đó chính là của vùng.
  const meter = a.meters.length > 1 ? a.meters.find((m) => m.meter_code === meterCode) : undefined
  const of = meter?.name ?? a.dma_name
  const target = meterCode ? { meter_code: meterCode } : { dma_id: a.dma_id }
  const reading = (meters.data ?? [])
    .filter((m) => !meterCode || m.meter_code === meterCode)
    .flatMap((m) => m.last_reading_at ?? [])
    .sort((x, y) => Date.parse(x) - Date.parse(y))
    .at(-1)
  const r = rangeOf(pick, a, reading ?? null)
  const nightTo = useMemo(() => {
    const t = a.closed_at ? new Date(a.closed_at).getTime() : Date.now()
    return new Date(Math.ceil(t / 3600e3) * 3600e3).toISOString()
  }, [a.closed_at])
  const night = useSeries({ ...target, grain: "night", from: daysAgo(60, Date.parse(nightTo)), to: nightTo })
  const flow = useSeries(meters.isPending ? null : { ...target, grain: "15m", from: r.from, to: r.to })
  const shown = useShown(flow, r)
  const frames = useMemo(
    () => flow.data && onFrames(flow.data, shown.fromMs, shown.toMs),
    [flow.data, shown.fromMs, shown.toMs],
  )
  const codes = a.events.map((e) => e.event_code)
  return (
    <>
      <Card title={`${CHART_LEGEND.night} ${of}`}>
        <QueryState q={night}>
          {(s) => {
            const p = last(s)
            return (
              <>
                <Kpis
                  items={[
                    { label: `Đêm ${fDate(p?.ts)}`, value: f2(p?.value), unit: "m³/h" },
                    ...against(p, CHART_LEGEND.normal),
                  ]}
                />
                <SeriesChart
                  series={s}
                  height={230}
                  eventCodes={codes}
                  markTs={a.leak_started_at}
                  ariaLabel={CHART_LEGEND.night}
                />
                <SeriesLegend series={s} />
              </>
            )
          }}
        </QueryState>
      </Card>
      <Card title={`${CHART_LEGEND.inflow} ${of}`} className={flow.isPlaceholderData ? "busy" : undefined}>
        <div className="rbar">
          <Seg<"leak" | "" | MapRangePreset>
            value={typeof pick === "object" ? "" : pick}
            onChange={(k) => k && setPick(k)}
            items={[
              ["leak", CHART_LEGEND.event],
              ...RANGE_PRESETS.map((k): [MapRangePreset, string] => [k, RANGE_LABEL[k]]),
            ]}
          />
          <RangeFields r={r} set={(x) => x.from && x.to && setPick({ from: x.from, to: x.to })} />
        </div>
        <QueryState q={flow} height={300}>
          {(s) => (
            <>
              <FlowStats
                s={frames ?? s}
                since={pick === "leak" && a.leak_started_at ? Date.parse(a.leak_started_at) : 0}
              />
              <SeriesChart
                series={frames ?? s}
                height={220}
                eventCodes={codes}
                markTs={a.leak_started_at}
                ariaLabel={`${CHART_LEGEND.inflow} ${of}`}
              />
              <SeriesLegend series={frames ?? s} />
            </>
          )}
        </QueryState>
      </Card>
    </>
  )
}

/** Mức bình thường của đúng đêm, đúng khung đó và chênh lệch so với mức ấy. */
function against(p: SeriesPoint | undefined, label: string) {
  const v = p?.value == null ? null : round2(p.value)
  const n = p?.normal == null ? null : round2(p.normal)
  return [
    { label, value: f2(n), unit: "m³/h" },
    { label: PERIOD_HEAD.deviation, value: fPct(v != null && n ? ((v - n) / n) * 100 : null) },
  ]
}

/** Khung cuối có số của khoảng đang xem, ghi rõ giờ; tổng thời gian bất thường tính từ `since`. */
function FlowStats({ s, since }: { s: Series; since: number }) {
  const p = last(s)
  const odd = s.points.filter((x) => x.is_anomaly && Date.parse(x.ts) >= since).length
  return (
    <Kpis
      items={[
        { label: p ? `${CHART_STAT.at} ${fTimeDate(p.ts)}` : CHART_LEGEND.value, value: f2(p?.value), unit: "m³/h" },
        ...against(p, CHART_STAT.normalThen),
        { label: PERIOD_HEAD.anomaly, value: fMinutes(odd * 15) },
      ]}
    />
  )
}
