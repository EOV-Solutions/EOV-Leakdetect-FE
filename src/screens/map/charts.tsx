/**
 * Phần dùng chung của khung đồng hồ và khung vùng trên màn Bản đồ /map: khoảng thời gian (nút nhanh, từ – đến),
 * thẻ biểu đồ, các biểu đồ phân tích. Khoảng nằm trên đường dẫn: ?r=1|7|30 hoặc ?from=…&to=….
 */

import { useNavigate, useSearch } from "@tanstack/react-router"
import { useMemo } from "react"
import { useSeries } from "@/api/queries"
import { DateTimeInput } from "@/components/DateTimeInput"
import { Icon } from "@/components/Icon"
import { SeriesChart, SeriesLegend } from "@/components/SeriesChart"
import { QueryState, Seg } from "@/components/ui"
import { fromLocalInput, toLocalInput } from "@/core/format"
import { CHART_LEGEND, DMA_CHART, RANGE_LABEL } from "@/core/labels"
import { type MapRangePreset, type MapSearch, RANGE_PRESETS } from "@/core/search"
import { ChartCard, Waiting } from "./card"
import { FlowDays, FlowKpis, PressureDays, PressureKpis, useDays } from "./DayCharts"
import { floorTo, iso, onFrames, onNights, useShown } from "./grid"
import { PeriodCard, type useDayPick } from "./PeriodCard"

export const MIN15 = 15 * 60e3
const DAY = 86400e3
const EARLIEST = "2000-01-01T00:00"

export interface Range {
  from: string
  to: string
  fromMs: number
  toMs: number
  /** Cuối khung của số đo cuối cùng: giờ, ngày sau đó chưa có số. */
  lastMs: number
  preset: MapRangePreset | null
}

/** Số đo đầu và cuối của đồng hồ (vùng: của các đồng hồ trong vùng). */
export interface Bounds {
  first: string | null
  last: string | null
}

type SetRange = (r: Pick<MapSearch, "r" | "from" | "to">) => void

/** Khoảng đang xem. Mốc của nút nhanh = số đo cuối, để đồng hồ đã ngừng gửi vẫn xem được đoạn cuối. */
export function useRange(b: Bounds): [Range, SetRange] {
  const s = useSearch({ from: "/_app/map" })
  const nav = useNavigate()
  const lastMs = floorTo(new Date(b.last ?? Date.now()).getTime(), MIN15) + MIN15
  let fromMs: number
  let toMs: number
  let preset: MapRangePreset | null = null
  const f = s.from ? new Date(s.from).getTime() : Number.NaN
  const t = s.to ? new Date(s.to).getTime() : Number.NaN
  if (!s.r && f < t) {
    fromMs = f
    toMs = t
  } else {
    preset = s.r ?? "1"
    toMs = lastMs
    fromMs = toMs - Number(preset) * DAY
  }
  // Trước số đo đầu tiên trong DB không có gì để vẽ: biểu đồ bắt đầu từ đó.
  const first = b.first ? floorTo(new Date(b.first).getTime(), MIN15) : null
  if (first != null && first > fromMs && first < toMs) fromMs = first
  const set = (r: Pick<MapSearch, "r" | "from" | "to">) =>
    nav({ to: "/map", search: { dma: s.dma, meter: s.meter, tab: s.tab, ...r } })
  return [{ from: iso(fromMs), to: iso(toMs), fromMs, toMs, lastMs, preset }, set]
}

/** Hai ô từ – đến của thanh khoảng xem. */
export function RangeFields({ r, set }: { r: Omit<Range, "lastMs">; set: SetRange }) {
  const now = toLocalInput(new Date().toISOString())
  /** Đổi một đầu; vượt qua đầu kia thì dời cả khoảng, giữ độ dài. */
  const move = (side: "from" | "to", v: string) => {
    const t = Date.parse(fromLocalInput(v))
    const len = r.toMs - r.fromMs
    if (side === "from") set({ from: iso(t), to: t < r.toMs ? r.to : iso(Math.min(t + len, Date.now())) })
    else set({ from: t > r.fromMs ? r.from : iso(t - len), to: iso(t) })
  }
  return (
    <div className="rfield">
      <Icon name="cal" size={16} />
      <DateTimeInput
        bare
        required
        ariaLabel="Từ"
        value={toLocalInput(r.from)}
        min={EARLIEST}
        max={now}
        pair={{ side: "from", other: toLocalInput(r.to) }}
        onChange={(v) => move("from", v)}
      />
      <Icon name="arrow" size={14} />
      <DateTimeInput
        bare
        required
        ariaLabel="Đến"
        value={toLocalInput(r.to)}
        min={EARLIEST}
        max={now}
        pair={{ side: "to", other: toLocalInput(r.from) }}
        onChange={(v) => move("to", v)}
      />
    </div>
  )
}

export function RangeBar({ r, set }: { r: Range; set: SetRange }) {
  return (
    <div className="rbar">
      <Seg
        value={r.preset ?? ("" as MapRangePreset)}
        onChange={(k) => set({ r: k })}
        items={RANGE_PRESETS.map((k) => [k, RANGE_LABEL[k]])}
      />
      <RangeFields r={r} set={set} />
    </div>
  )
}

type DayPick = ReturnType<typeof useDayPick>

/** Tab Phân tích lưu lượng của DMA, đồng hồ: theo thời gian, theo khung giờ của một ngày, ban đêm. */
export function FlowCharts({
  target,
  r,
  dayPick,
}: {
  target: { meter_code: string } | { dma_id: string }
  r: Range
  dayPick: DayPick
}) {
  const names = "meter_code" in target ? { flow: CHART_LEGEND.inflow, night: CHART_LEGEND.night } : DMA_CHART
  const flow = useSeries({ ...target, grain: "15m", from: r.from, to: r.to })
  const night = useSeries({ ...target, grain: "night", from: iso(floorTo(r.fromMs, DAY)), to: r.to })
  const { fromMs, toMs, lastMs } = useShown(night, r)
  const nights = useMemo(
    () => night.data && onNights(night.data, { fromMs, toMs, lastMs }),
    [night.data, fromMs, toMs, lastMs],
  )
  return (
    <div className="cgrid">
      {flow.data && <FlowKpis s={flow.data} night={nights} dma={"dma_id" in target} />}
      <TimeChart title={names.flow} q={flow} r={r} />
      <PeriodCard target={target} dayPick={dayPick} />
      {night.isPending ? (
        r.toMs - r.fromMs > 2 * DAY && <Waiting title={names.night} height={180} />
      ) : (
        <QueryState q={night}>
          {() =>
            // Một đêm thì không có đường để vẽ.
            nights &&
            nights.points.length > 1 && (
              <ChartCard title={names.night} legend={<SeriesLegend series={nights} />} busy={night.isPlaceholderData}>
                <SeriesChart series={nights} height={180} grow ariaLabel={names.night} />
              </ChartCard>
            )
          }
        </QueryState>
      )}
      <FlowDays target={target} r={r} night={nights} />
    </div>
  )
}

/** Tab Phân tích áp lực của đồng hồ: theo thời gian, theo khung giờ của một ngày. */
export function PressureCharts({ code, r, dayPick }: { code: string; r: Range; dayPick: DayPick }) {
  const target = { meter_code: code }
  const q = useSeries({ ...target, grain: "15m", from: r.from, to: r.to, quantity: "pressure" })
  const d = useDays(target, r, "pressure")
  return (
    <div className="cgrid">
      {q.data && <PressureKpis s={q.data} days={d.whole} />}
      <TimeChart title="Áp lực" q={q} r={r} />
      <PeriodCard target={target} quantity="pressure" dayPick={dayPick} />
      <PressureDays code={code} r={r} d={d} />
    </div>
  )
}

/** Số đo của khoảng đang xem, đủ mọi khung 15 phút: khung không có số thì để trống đúng chỗ. */
function TimeChart({ title, q, r }: { title: string; q: ReturnType<typeof useSeries>; r: Range }) {
  const shown = useShown(q, r)
  const full = useMemo(() => q.data && onFrames(q.data, shown.fromMs, shown.toMs), [q.data, shown.fromMs, shown.toMs])
  if (q.isPending) return <Waiting title={title} height={210} />
  return (
    <QueryState q={q}>
      {(s) => (
        <ChartCard title={title} legend={<SeriesLegend series={full ?? s} />} busy={q.isPlaceholderData}>
          <SeriesChart series={full ?? s} height={210} grow ariaLabel={title} />
        </ChartCard>
      )}
    </QueryState>
  )
}
