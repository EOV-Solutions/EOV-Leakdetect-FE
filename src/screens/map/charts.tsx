/**
 * Phần dùng chung của khung đồng hồ và khung vùng trên màn Bản đồ /map: khoảng thời gian (nút nhanh, từ – đến),
 * thẻ biểu đồ, các biểu đồ phân tích. Khoảng nằm trên đường dẫn: ?r=1|7|30 hoặc ?from=…&to=….
 */

import { useNavigate, useSearch } from "@tanstack/react-router"
import { type ReactNode, useEffect, useMemo, useState } from "react"
import { useSeries } from "@/api/queries"
import { DateTimeInput } from "@/components/DateTimeInput"
import { Icon } from "@/components/Icon"
import { type ChartRange, SeriesChart, SeriesLegend } from "@/components/SeriesChart"
import { Loading, QueryState, Seg } from "@/components/ui"
import { fromLocalInput, toLocalInput } from "@/core/format"
import { CHART_LEGEND, RANGE_LABEL } from "@/core/labels"
import { type MapRangePreset, type MapSearch, RANGE_PRESETS } from "@/core/search"
import { onFrames, useShown } from "./grid"
import { PeriodCard, useDayPick } from "./PeriodCard"

export const MIN15 = 15 * 60e3
const HOUR = 3600e3
const DAY = 86400e3
const VN_OFF = 7 * HOUR
const EARLIEST = "2000-01-01T00:00"

/** Đầu khung theo giờ VN. */
export const floorTo = (ms: number, step: number) => Math.floor((ms + VN_OFF) / step) * step - VN_OFF
export const iso = (ms: number) => new Date(ms).toISOString()

export interface Range {
  from: string
  to: string
  fromMs: number
  toMs: number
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
    nav({ to: "/map", search: { dma: s.dma, meter: s.meter, tab: s.tab, ...r } })
  return [{ from: iso(fromMs), to: iso(toMs), fromMs, toMs, preset }, set]
}

/** Hai ô từ – đến của thanh khoảng xem. */
export function RangeFields({ r, set }: { r: Range; set: SetRange }) {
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

/** Thẻ biểu đồ: tên bên trái, chú giải bên phải, biểu đồ bên dưới. */
export function ChartCard({
  title,
  legend,
  stats,
  busy,
  id,
  children,
}: {
  title: string
  legend?: ReactNode
  stats?: ReactNode
  /** Đang lấy số của khoảng mới: hình cũ mờ đi. */
  busy?: boolean
  id?: string
  children: ReactNode
}) {
  return (
    <section className={`ccard${busy ? " busy" : ""}`} id={id}>
      <header>
        <h4>{title}</h4>
        {legend}
      </header>
      {stats}
      {children}
    </section>
  )
}

/** Chỗ của một biểu đồ đang tải lần đầu, giữ sẵn chiều cao để khung không nhảy. */
function Waiting({ title, height }: { title: string; height: number }) {
  return (
    <ChartCard title={title}>
      <Loading height={height} />
    </ChartCard>
  )
}

/**
 * Các biểu đồ phân tích. Vùng: lưu lượng theo thời gian, theo khung giờ của một ngày, ban đêm.
 * Đồng hồ: thêm áp lực (không cộng trừ thành áp lực của vùng được), ngay dưới lưu lượng, cùng trục thời gian:
 * trỏ, phóng to ở biểu đồ này thì biểu đồ kia theo.
 */
export function AnalysisCharts({ target, r }: { target: { meter_code: string } | { dma_id: string }; r: Range }) {
  const meter = "meter_code" in target ? target.meter_code : null
  const span = { grain: "15m", from: r.from, to: r.to } as const
  const flow = useSeries({ ...target, ...span })
  const pres = useSeries(meter ? { meter_code: meter, ...span, quantity: "pressure" } : null)
  // Lưu lượng đêm: ít nhất 30 đêm tính tới cuối khoảng.
  const night = useSeries({
    ...target,
    grain: "night",
    from: iso(Math.min(r.fromMs, r.toMs - 30 * DAY)),
    to: r.to,
  })
  // Đủ mọi khung 15 phút của khoảng: hai biểu đồ thẳng hàng theo giờ, khung không có số thì để trống đúng chỗ.
  const fr = useShown(flow, r)
  const pr = useShown(pres, r)
  const f = useMemo(() => flow.data && onFrames(flow.data, fr.fromMs, fr.toMs), [flow.data, fr.fromMs, fr.toMs])
  const p = useMemo(() => pres.data && onFrames(pres.data, pr.fromMs, pr.toMs), [pres.data, pr.fromMs, pr.toMs])
  const [hover, setHover] = useState<string | null>(null)
  const [view, setView] = useState<ChartRange>(null)
  const linked = meter ? { syncTs: hover, onHoverTs: setHover, view, onView: setView } : {}
  const dayPick = useDayPick(r.toMs - 1)
  const flowTitle = meter ? "Lưu lượng" : CHART_LEGEND.inflow
  useScrollToPressure(!flow.isPending && !pres.isPending)
  return (
    <>
      {flow.isPending ? (
        <Waiting title={flowTitle} height={210} />
      ) : (
        <QueryState q={flow}>
          {(s) => (
            <ChartCard title={flowTitle} legend={<SeriesLegend series={f ?? s} />} busy={flow.isPlaceholderData}>
              <SeriesChart series={f ?? s} height={210} ariaLabel={flowTitle} {...linked} />
            </ChartCard>
          )}
        </QueryState>
      )}
      {meter &&
        (pres.isPending ? (
          <Waiting title={PRESSURE} height={190} />
        ) : (
          <QueryState q={pres}>
            {(s) => (
              <ChartCard
                title={PRESSURE}
                id={PRESSURE_ID}
                legend={<SeriesLegend series={p ?? s} />}
                busy={pres.isPlaceholderData}
              >
                <SeriesChart series={p ?? s} height={190} ariaLabel={PRESSURE} {...linked} />
              </ChartCard>
            )}
          </QueryState>
        ))}
      <PeriodCard target={target} dayPick={dayPick} />
      {meter && <PeriodCard target={target} quantity="pressure" dayPick={dayPick} />}
      {night.isPending ? (
        <Waiting title={CHART_LEGEND.night} height={180} />
      ) : (
        <QueryState q={night}>
          {(s) => (
            <ChartCard title={CHART_LEGEND.night} legend={<SeriesLegend series={s} />} busy={night.isPlaceholderData}>
              <SeriesChart series={s} height={180} ariaLabel={CHART_LEGEND.night} />
            </ChartCard>
          )}
        </QueryState>
      )}
    </>
  )
}

const PRESSURE = "Áp lực"
const PRESSURE_ID = "ap-luc"

/** Mở từ nút áp lực ở khung vùng (?at=pressure): cuộn tới biểu đồ áp lực một lần, rồi bỏ khỏi đường dẫn. */
function useScrollToPressure(ready: boolean) {
  const s = useSearch({ from: "/_app/map" })
  const nav = useNavigate()
  useEffect(() => {
    if (!ready || s.at !== "pressure") return
    document.getElementById(PRESSURE_ID)?.scrollIntoView({ block: "start" })
    nav({ to: "/map", search: { ...s, at: undefined }, replace: true })
  }, [ready, s, nav])
}
