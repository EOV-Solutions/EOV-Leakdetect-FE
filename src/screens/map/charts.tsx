/**
 * Phần dùng chung của khung đồng hồ và khung vùng trên màn Bản đồ /map: khoảng thời gian (nút nhanh, từ – đến),
 * thẻ biểu đồ, hai biểu đồ phân tích. Khoảng nằm trên đường dẫn: ?r=1|7|30 hoặc ?from=…&to=….
 */

import { useNavigate, useSearch } from "@tanstack/react-router"
import type { ReactNode } from "react"
import { useSeries } from "@/api/queries"
import type { ReadingStep } from "@/api/types"
import { DateTimeInput } from "@/components/DateTimeInput"
import { SeriesChart, SeriesLegend } from "@/components/SeriesChart"
import { QueryState, Seg } from "@/components/ui"
import { fromLocalInput, toLocalInput } from "@/core/format"
import { CHART_LEGEND } from "@/core/labels"
import { type MapRangePreset, type MapSearch, RANGE_PRESETS } from "@/core/search"
import { PeriodCard } from "./PeriodCard"

const MIN15 = 15 * 60e3
const HOUR = 3600e3
const DAY = 86400e3
const VN_OFF = 7 * HOUR
export const STEP_MS: Record<ReadingStep, number> = { "15m": MIN15, "1h": HOUR, "1d": DAY }
const EARLIEST = "2000-01-01T00:00"
const PRESET_LABEL: Record<MapRangePreset, string> = { "1": "24 giờ", "7": "7 ngày", "30": "30 ngày" }

/** Đầu khung theo giờ VN. */
export const floorTo = (ms: number, step: number) => Math.floor((ms + VN_OFF) / step) * step - VN_OFF
export const iso = (ms: number) => new Date(ms).toISOString()

/** Bước gộp theo độ dài khoảng: đến 7 ngày 15 phút, đến 31 ngày 1 giờ, dài hơn 1 ngày. */
function stepFor(fromMs: number, toMs: number): ReadingStep {
  const d = (toMs - fromMs) / DAY
  return d <= 7 ? "15m" : d <= 31 ? "1h" : "1d"
}

export interface Range {
  from: string
  to: string
  fromMs: number
  toMs: number
  preset: MapRangePreset | null
  step: ReadingStep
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
    toMs = floorTo(new Date(b.last ?? Date.now()).getTime(), MIN15) + MIN15
    fromMs = toMs - Number(preset) * DAY
  }
  // Trước số đo đầu tiên trong DB không có gì để vẽ: biểu đồ bắt đầu từ đó.
  const first = b.first ? floorTo(new Date(b.first).getTime(), MIN15) : null
  if (first != null && first > fromMs && first < toMs) fromMs = first
  const set = (r: Pick<MapSearch, "r" | "from" | "to">) =>
    nav({ to: "/map", search: (prev: MapSearch) => ({ dma: prev.dma, meter: prev.meter, ...r }) })
  return [{ from: iso(fromMs), to: iso(toMs), fromMs, toMs, preset, step: stepFor(fromMs, toMs) }, set]
}

export function RangeBar({ r, set }: { r: Range; set: SetRange }) {
  const now = toLocalInput(new Date().toISOString())
  return (
    <div className="rbar">
      <Seg
        value={r.preset ?? ("" as MapRangePreset)}
        onChange={(k) => set({ r: k })}
        items={RANGE_PRESETS.map((k) => [k, PRESET_LABEL[k]])}
      />
      <span className="rdates">
        <b>Từ</b>
        <DateTimeInput
          required
          ariaLabel="Từ"
          value={toLocalInput(r.from)}
          min={EARLIEST}
          max={toLocalInput(r.to)}
          onChange={(v) => set({ from: fromLocalInput(v), to: r.to })}
        />
        <b>Đến</b>
        <DateTimeInput
          required
          ariaLabel="Đến"
          value={toLocalInput(r.to)}
          min={toLocalInput(r.from)}
          max={now}
          onChange={(v) => set({ from: r.from, to: fromLocalInput(v) })}
        />
      </span>
    </div>
  )
}

/** Thẻ biểu đồ: tên bên trái, chú giải bên phải, biểu đồ bên dưới. */
export function ChartCard({
  title,
  legend,
  stats,
  children,
}: {
  title: string
  legend?: ReactNode
  stats?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="ccard">
      <header>
        <h4>{title}</h4>
        {legend}
      </header>
      {stats}
      {children}
    </section>
  )
}

/**
 * Các biểu đồ phân tích của một đồng hồ hoặc một vùng: lưu lượng theo khung 15 phút (dải bình thường, chấm đỏ
 * bất thường, đoạn nghi rò rỉ) theo khung giờ của một ngày, và lưu lượng ban đêm.
 */
export function AnalysisCharts({ target, r }: { target: { meter_code: string } | { dma_id: string }; r: Range }) {
  const flow = useSeries({ ...target, grain: "15m", from: r.from, to: r.to, step: r.step })
  // Lưu lượng đêm: ít nhất 30 đêm tính tới cuối khoảng.
  const night = useSeries({
    ...target,
    grain: "night",
    from: iso(Math.min(r.fromMs, r.toMs - 30 * DAY)),
    to: r.to,
  })
  const flowTitle = "dma_id" in target ? CHART_LEGEND.inflow : "Lưu lượng"
  return (
    <>
      <QueryState q={flow}>
        {(s) => (
          <ChartCard title={flowTitle} legend={<SeriesLegend series={s} />}>
            <SeriesChart series={s} height={210} daily={r.step === "1d"} ariaLabel={flowTitle} />
          </ChartCard>
        )}
      </QueryState>
      <PeriodCard key={"dma_id" in target ? target.dma_id : target.meter_code} target={target} lastMs={r.toMs - 1} />
      <QueryState q={night}>
        {(s) => (
          <ChartCard title={CHART_LEGEND.night} legend={<SeriesLegend series={s} />}>
            <SeriesChart series={s} height={180} ariaLabel={CHART_LEGEND.night} />
          </ChartCard>
        )}
      </QueryState>
    </>
  )
}
