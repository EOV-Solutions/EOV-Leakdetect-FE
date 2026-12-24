/**
 * Các biểu đồ gom từ chuỗi 15 phút của khung DMA và khung đồng hồ (màn Bản đồ /map): theo giờ, theo ngày, theo giờ
 * trong ngày, theo đêm. Luôn theo đúng khoảng đang chọn ở thanh trên của tab.
 */

import { type ReactNode, useMemo } from "react"
import { useSeries } from "@/api/queries"
import type { Series } from "@/api/types"
import { Columns } from "@/components/Columns"
import { HeatGrid } from "@/components/HeatGrid"
import { Scatter } from "@/components/Scatter"
import { Empty } from "@/components/ui"
import { f0, f1, f2, fDate, fDateTime, fMinutes, fSigned, fTime } from "@/core/format"
import { CHART_LEGEND, PANEL_CHART as N } from "@/core/labels"
import { ChartCard, Waiting } from "./card"
import type { Range } from "./charts"
import { iso, useShown } from "./grid"
import { PanelKpis } from "./PanelKpis"
import {
  abnormal,
  average,
  type Bin,
  binsOf,
  DAY,
  type DayStat,
  daysOf,
  extremes,
  HOUR,
  HOURS,
  hoursOf,
  planOf,
  shadeRange,
  spanOf,
  spread,
  stepName,
} from "./stats"

type Target = { meter_code: string } | { dma_id: string }
type Quantity = "flow" | "pressure"

const BLUE = "var(--acc)"
const TEAL = "var(--c-p)"
const WEEKEND = "var(--m2)"
const HIGH = "var(--red)"
const LOW = "var(--m3)"
const NIGHT = "var(--m4)"
const INK = "var(--ink)"
const WEEK = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"]

const pct = (v: number | null | undefined) => (v == null ? "--" : `${f1(v)}%`)
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** Lúc của một cột: "16/12 18:00", "06/12". */
export const whenOf = (b: { at: string }, step: number) => (step < DAY ? fDateTime(b.at) : fDate(b.at))

/** Trục và tên ở đầu ô rê chuột của các cột: "16/12 05:00 – 06:00", "Chủ nhật 13/12". */
export const axisOf = (bins: { at: string; end?: string }[], step: number) => ({
  labels: bins.map((b) => (step < DAY ? fTime(b.at) : fDate(b.at))),
  titles: bins.map((b) =>
    step < DAY
      ? `${fDateTime(b.at)} – ${fTime(b.end)}`
      : `${WEEK[new Date(Date.parse(b.at) + 7 * HOUR).getUTCDay()]} ${fDate(b.at)}`,
  ),
  time: step < DAY && bins.length ? Date.parse(bins[0].at) : undefined,
})

/** Số của khoảng đang chọn: `bins` là các cột, `days` và `points` chỉ gồm số trong khoảng, `whole` là trọn các ngày đó. */
export function useDays(target: Target, r: Range, quantity: Quantity) {
  const w = spanOf(r)
  const q = useSeries({ ...target, grain: "15m", from: iso(w.from), to: iso(w.to), quantity })
  const { fromMs, toMs, lastMs } = useShown(q, r)
  const data = useMemo(() => {
    const all = q.data?.points ?? []
    const shown = { fromMs, toMs, lastMs }
    const plan = planOf(shown)
    const span = spanOf(shown)
    return {
      step: plan.step,
      bins: binsOf(all, plan),
      days: daysOf(all, fromMs, toMs),
      whole: daysOf(all, span.from, span.to),
      points: all.filter((p) => Date.parse(p.ts) >= fromMs && Date.parse(p.ts) < toMs),
    }
  }, [q.data, fromMs, toMs, lastMs])
  return { q, busy: q.isPlaceholderData, ...data }
}
type DayData = ReturnType<typeof useDays>

const best = <T,>(xs: T[], of: (x: T) => number | null, sign: 1 | -1) =>
  xs.reduce<T | null>((a, x) => {
    const v = of(x)
    if (v == null) return a
    const b = a && of(a)
    return b == null || v * sign > b * sign ? x : a
  }, null)

function Card({
  title,
  note,
  busy,
  empty,
  stats,
  children,
}: {
  title: string
  note?: string
  busy?: boolean
  empty?: boolean
  stats?: ReactNode
  children: ReactNode
}) {
  return (
    <ChartCard
      title={title}
      busy={busy}
      legend={note && <span className="bstep">{note}</span>}
      stats={empty ? undefined : stats}
    >
      {empty ? <Empty /> : children}
    </ChartCard>
  )
}

/* ---------------------------------------------------------------- số chính của tab */

/** Có số và mức bình thường thì mới biết bất thường hay không. */
const isJudged = (s: Series) => s.points.some((p) => p.value != null && p.normal != null)

/** Tab Phân tích lưu lượng. `s`: chuỗi của khoảng đang xem; `night`: chuỗi ban đêm. */
export function FlowKpis({ s, night, dma }: { s: Series; night?: Series; dma: boolean }) {
  const { min, max } = extremes(s.points)
  const bad = abnormal(s.points)
  const spent = (n: number) => (isJudged(s) ? fMinutes(n) : "--")
  const last = night?.points.filter((p) => p.value != null).at(-1)
  const u = s.unit
  const over = last?.normal == null || last.value == null ? "--" : fSigned(last.value - last.normal)
  if (dma) {
    const at = last && fDate(last.ts)
    return (
      <PanelKpis
        tab
        brief
        items={[
          { label: "Lưu lượng trung bình", value: f2(average(s.points)), unit: u },
          { label: "Lưu lượng cao nhất", value: f2(max?.value), unit: u, sub: max ? fDateTime(max.at) : undefined },
          { label: "Lưu lượng thấp nhất", value: f2(min?.value), unit: u, sub: min ? fDateTime(min.at) : undefined },
          { label: "Lưu lượng ban đêm", value: f2(last?.value), unit: u, sub: at },
          {
            label: "Đêm so với mức bình thường",
            value: over,
            unit: u,
            sub: at,
            tone: last?.is_anomaly ? "bad" : undefined,
          },
          {
            label: "Thời gian bất thường",
            value: spent(bad.high + bad.low),
            tone: bad.high + bad.low ? "bad" : undefined,
          },
        ]}
      />
    )
  }
  return (
    <PanelKpis
      tab
      items={[
        { label: N.mean, value: f2(average(s.points)), unit: u },
        { label: `${N.max} (15 phút)`, value: f2(max?.value), unit: u, sub: fDateTime(max?.at) },
        { label: `${N.min} (15 phút)`, value: f2(min?.value), unit: u, sub: fDateTime(min?.at) },
        { label: "Đêm gần nhất", value: f2(last?.value), unit: u, sub: last && `Đêm ${fDate(last.ts)}` },
        {
          label: "So với mức bình thường",
          value: over,
          unit: u,
          sub: last && `Đêm ${fDate(last.ts)}`,
          tone: last?.is_anomaly ? "bad" : undefined,
        },
        {
          label: "Thời gian bất thường",
          value: spent(bad.high + bad.low),
          tone: bad.high + bad.low ? "bad" : undefined,
        },
      ]}
    />
  )
}

/** Tab Phân tích áp lực của đồng hồ. */
export function PressureKpis({ s, days }: { s: Series; days: DayStat[] }) {
  const { min, max } = extremes(s.points)
  const bad = abnormal(s.points)
  const spent = (n: number) => (isJudged(s) ? fMinutes(n) : "--")
  const swing = days.flatMap((d) => (d.max && d.min ? [{ value: d.max.value - d.min.value }] : []))
  return (
    <PanelKpis
      tab
      items={[
        { label: N.mean, value: f2(average(s.points)), unit: "m" },
        { label: `${N.max} (15 phút)`, value: f2(max?.value), unit: "m", sub: fDateTime(max?.at) },
        { label: `${N.min} (15 phút)`, value: f2(min?.value), unit: "m", sub: fDateTime(min?.at) },
        {
          label: "Dao động trong ngày",
          value: f2(average(swing)),
          unit: "m",
          sub: days.length ? `Trung bình ${swing.length} ngày` : undefined,
        },
        { label: "Thời gian thấp bất thường", value: spent(bad.low), tone: bad.low ? "bad" : undefined },
        { label: "Thời gian cao bất thường", value: spent(bad.high), tone: bad.high ? "bad" : undefined },
      ]}
    />
  )
}

/* ---------------------------------------------------------------- các thẻ */

/** Từng giờ của từng ngày; chấm đỏ là giờ có điểm bất thường. */
function HeatCard({ d: { bins, whole, busy }, quantity }: { d: DayData; quantity: Quantity }) {
  // Cùng các ngày với các biểu đồ cột mỗi ngày.
  const end = Date.parse(bins.at(-1)?.end ?? "")
  const days = whole.filter((d) => Date.parse(d.at) < end)
  const [lo, hi] = shadeRange(days.flatMap((d) => d.hours).filter((v): v is number => v != null))
  const at = (sign: 1 | -1) => {
    const cells = days.flatMap((d) => d.hours.map((v, h) => ({ v, h, d })))
    const x = best(cells, (c) => c.v, sign)
    return x ? { value: f2(x.v), sub: `${x.h}h ${fDate(x.d.at)}` } : { value: "--" }
  }
  const unit = quantity === "flow" ? "m³/h" : "m"
  const names = axisOf(days, DAY)
  return (
    <Card
      title={N.heat[quantity]}
      note="Trung bình mỗi giờ"
      busy={busy}
      stats={
        <PanelKpis
          items={[
            { label: "Giờ cao nhất", unit, ...at(1) },
            { label: "Giờ thấp nhất", unit, ...at(-1) },
            {
              label: "Số giờ có bất thường",
              value: String(days.reduce((a, d) => a + d.bad.filter(Boolean).length, 0)),
            },
          ]}
        />
      }
    >
      <HeatGrid
        rows={HOURS}
        cols={names.labels}
        values={HOURS.map((_, h) => days.map((d) => d.hours[h]))}
        marks={HOURS.map((_, h) => days.map((d) => d.bad[h] > 0))}
        markName="Có bất thường"
        color={quantity === "flow" ? BLUE : TEAL}
        lo={lo}
        hi={hi}
        fmt={f2}
        unit={unit}
        title={(h, d) => `${names.titles[d]}, ${h}h – ${h + 1}h`}
        name={N.mean}
        extra={(h, d) => (days[d].bad[h] ? [{ label: "Bất thường", value: fMinutes(days[d].bad[h]) }] : [])}
        ariaLabel={N.heat[quantity]}
      />
    </Card>
  )
}

/** Mỗi cột một giờ hoặc một ngày; cột ngày thì tách màu ngày thường, cuối tuần. */
function MeanCard({ d: { bins, step, busy }, dma }: { d: DayData; dma: boolean }) {
  const byDay = step === DAY
  const weekend = byDay && bins.some((b) => b.weekend)
  const mean = (w: boolean) => average(bins.filter((b) => b.weekend === w).map((b) => ({ value: b.mean })))
  const top = best(bins, (b) => b.mean, 1)
  const low = best(bins, (b) => b.mean, -1)
  const u = stepName(step)
  const title = N.daily(u)
  return (
    <Card
      title={title}
      busy={busy}
      stats={
        <PanelKpis
          brief={dma}
          items={[
            ...(byDay
              ? [
                  { label: dma ? N.weekday : `${N.weekday} trung bình`, value: f2(mean(false)), unit: "m³/h" },
                  ...(weekend
                    ? [{ label: dma ? N.weekend : `${N.weekend} trung bình`, value: f2(mean(true)), unit: "m³/h" }]
                    : []),
                ]
              : []),
            {
              label: `${cap(u)} cao nhất`,
              value: f2(top?.mean),
              unit: "m³/h",
              sub: top ? whenOf(top, step) : undefined,
            },
            ...(byDay
              ? []
              : [
                  {
                    label: `${cap(u)} thấp nhất`,
                    value: f2(low?.mean),
                    unit: "m³/h",
                    sub: low ? whenOf(low, step) : undefined,
                  },
                ]),
          ]}
        />
      }
    >
      <Columns
        {...axisOf(bins, step)}
        series={[
          {
            name: N.mean,
            color: BLUE,
            values: bins.map((b) => b.mean),
            colors: bins.map((b) => (byDay && b.weekend ? WEEKEND : undefined)),
          },
        ]}
        legend={
          weekend
            ? [
                { color: BLUE, label: N.weekday },
                { color: WEEKEND, label: N.weekend },
              ]
            : []
        }
        extra={(i) => [
          { label: N.max, value: `${f2(bins[i].max?.value)}, ${fTime(bins[i].max?.at)}` },
          { label: N.min, value: `${f2(bins[i].min?.value)}, ${fTime(bins[i].min?.at)}` },
        ]}
        unit="m³/h"
        ariaLabel={title}
      />
    </Card>
  )
}

/** Nhịp trong ngày: ngày thường cạnh cuối tuần. */
function HourlyFlowCard({ d: { days, busy }, dma }: { d: DayData; dma: boolean }) {
  const all = hoursOf(days).map((x, h) => ({ ...x, h }))
  const top = best(all, (x) => x.mean, 1)
  const low = best(all, (x) => x.mean, -1)
  const series = [
    { name: N.weekday, color: BLUE, days: days.filter((d) => !d.weekend) },
    { name: N.weekend, color: WEEKEND, days: days.filter((d) => d.weekend) },
  ]
    .map((x) => ({ name: x.name, color: x.color, values: hoursOf(x.days).map((h) => h.mean) }))
    .filter((x) => x.values.some((v) => v != null))
  return (
    <Card
      title={N.hourly.flow}
      busy={busy}
      stats={
        <PanelKpis
          brief={dma}
          items={[
            { label: "Giờ dùng nhiều nhất", value: f2(top?.mean), unit: "m³/h", sub: top ? HOURS[top.h] : undefined },
            { label: "Giờ dùng ít nhất", value: f2(low?.mean), unit: "m³/h", sub: low ? HOURS[low.h] : undefined },
          ]}
        />
      }
    >
      <Columns
        labels={HOURS}
        titles={HOURS.map((_, h) => `${h}h – ${h + 1}h`)}
        fromStart
        series={series}
        legend={series.map((x) => ({ color: x.color, label: x.name }))}
        unit="m³/h"
        ariaLabel={N.hourly.flow}
      />
    </Card>
  )
}

const nightAxis = (ps: Series["points"]) =>
  axisOf(
    ps.map((p) => ({ at: p.ts })),
    DAY,
  )

/** Đêm cao hơn, thấp hơn khoảng bình thường thì có màu riêng. */
const nightTone = (p: Series["points"][number]) =>
  p.value == null
    ? undefined
    : p.upper != null && p.value > p.upper
      ? HIGH
      : p.lower != null && p.value < p.lower
        ? LOW
        : undefined

/** Trung bình cả ngày của từng đêm. */
const dayMeans = (ps: Series["points"], whole: DayStat[]) => {
  const by = new Map(whole.map((d) => [Date.parse(d.at), d.mean]))
  return ps.map((p) => by.get(Date.parse(p.ts)) ?? null)
}

const share = (night: number | null, mean: number | null | undefined) =>
  night == null || !mean || mean <= 0 ? null : (night / mean) * 100

const lastOf = (xs: (number | null)[]) => xs.reduce<number>((a, v, i) => (v == null ? a : i), -1)

/**
 * Khung DMA: mỗi ngày hai cột, ban đêm và trung bình cả ngày, vạch là mức bình thường của ban đêm.
 * Đêm vượt khoảng bình thường thì cột đêm đổi màu.
 */
function NightCard({ d: { whole, busy }, night }: { d: DayData; night: Series }) {
  const ps = night.points
  const day = dayMeans(ps, whole)
  const shares = ps.map((p, i) => share(p.value, day[i]))
  const last = lastOf(shares)
  const out = ps.map(nightTone)
  const judged = ps.filter((p) => p.value != null && p.upper != null).length
  const over = out.filter((c) => c === HIGH).length
  return (
    <Card
      title={N.night}
      busy={busy}
      stats={
        <PanelKpis
          brief
          items={[
            { label: N.nightShare, value: pct(shares[last]), sub: last < 0 ? undefined : fDate(ps[last].ts) },
            { label: "Số đêm cao hơn khoảng bình thường", value: judged ? `${over}/${judged}` : "--" },
          ]}
        />
      }
    >
      <Columns
        {...nightAxis(ps)}
        series={[
          { name: "Ban đêm", color: NIGHT, values: ps.map((p) => p.value), colors: out },
          { name: "Trung bình cả ngày", color: BLUE, values: day },
        ]}
        level={{ name: "Mức bình thường ban đêm", color: INK, values: ps.map((p) => p.normal), of: 0 }}
        legend={[
          ...(ps.some((p, i) => p.value != null && !out[i]) ? [{ color: NIGHT, label: "Ban đêm" }] : []),
          ...(over ? [{ color: HIGH, label: `Ban đêm ${CHART_LEGEND.above.toLowerCase()}` }] : []),
          ...(out.includes(LOW) ? [{ color: LOW, label: `Ban đêm ${CHART_LEGEND.below.toLowerCase()}` }] : []),
          { color: BLUE, label: "Trung bình cả ngày" },
        ]}
        extra={(i) => [{ label: N.nightShare, value: pct(shares[i]) }]}
        unit="m³/h"
        ariaLabel={N.night}
      />
    </Card>
  )
}

/** Khung đồng hồ: phần thực tế trừ mức bình thường của từng đêm. */
function NightOverCard({ night }: { night: Series }) {
  const from = night.points.findIndex((p) => p.normal != null && p.value != null)
  const ps = from < 0 ? [] : night.points.slice(from)
  const over = ps.map((p) => (p.value == null || p.normal == null ? null : p.value - p.normal))
  const judged = over.filter((v) => v != null).length
  const last = lastOf(over)
  const count = (c: string) => ps.filter((p) => nightTone(p) === c).length
  return (
    <Card
      title={N.nightOver}
      empty={!ps.length}
      stats={
        <PanelKpis
          items={[
            {
              label: "Đêm gần nhất",
              value: fSigned(over[last]),
              unit: "m³/h",
              sub: last < 0 ? undefined : fDate(ps[last].ts),
            },
            { label: "Số đêm cao hơn khoảng", value: `${count(HIGH)}/${judged}` },
            { label: "Số đêm thấp hơn khoảng", value: `${count(LOW)}/${judged}` },
          ]}
        />
      }
    >
      <Columns
        {...nightAxis(ps)}
        titles={ps.map((p) => `Đêm ${fDate(p.ts)}`)}
        series={[{ name: "Chênh lệch", color: BLUE, values: over, colors: ps.map(nightTone) }]}
        legend={[
          { color: BLUE, label: "Trong khoảng bình thường" },
          { color: HIGH, label: CHART_LEGEND.above },
          { color: LOW, label: CHART_LEGEND.below },
        ]}
        extra={(i) => [
          { label: CHART_LEGEND.night, value: f2(ps[i].value) },
          { label: CHART_LEGEND.normal, value: f2(ps[i].normal) },
        ]}
        fmt={fSigned}
        unit="m³/h"
        ariaLabel={N.nightOver}
      />
    </Card>
  )
}

/** Khung đồng hồ: lưu lượng ban đêm bằng bao nhiêu phần trăm trung bình của chính ngày đó. */
function NightShareCard({ d: { whole, busy }, night }: { d: DayData; night: Series }) {
  const ps = night.points
  const day = dayMeans(ps, whole)
  const shares = ps.map((p, i) => share(p.value, day[i]))
  const last = lastOf(shares)
  return (
    <Card
      title={N.nightShare}
      busy={busy}
      stats={
        <PanelKpis
          items={[
            { label: "Ngày gần nhất", value: pct(shares[last]), sub: last < 0 ? undefined : fDate(ps[last].ts) },
            { label: N.mean, value: pct(average(shares.map((value) => ({ value })))) },
          ]}
        />
      }
    >
      <Columns
        {...nightAxis(ps)}
        series={[{ name: N.nightShare, color: "var(--violet)", values: shares }]}
        extra={(i) => [
          { label: CHART_LEGEND.night, value: `${f2(ps[i].value)} m³/h` },
          { label: "Trung bình cả ngày", value: `${f2(day[i])} m³/h` },
        ]}
        fmt={f1}
        unit="%"
        ariaLabel={N.nightShare}
      />
    </Card>
  )
}

function AbnormalCard({ d: { bins: all, step, busy } }: { d: DayData }) {
  // Trước khi AI có mức bình thường thì chưa so được.
  const from = all.findIndex((b) => b.judged)
  const bins = from < 0 ? [] : all.slice(from)
  const sum = (k: "high" | "low") => bins.reduce((a, b) => a + b[k], 0)
  // Cột một giờ thì tính bằng phút, cột một ngày trở lên thì bằng giờ.
  const byHour = step < DAY
  const spent = (k: "high" | "low") => bins.map((b) => (b.judged ? b[k] / (byHour ? 1 : 60) : null))
  const title = N.abnormal(stepName(step))
  return (
    <Card
      title={title}
      busy={busy}
      empty={!bins.length}
      stats={
        <PanelKpis
          items={[
            { label: "Cao hơn bình thường", value: fMinutes(sum("high")) },
            { label: "Thấp hơn bình thường", value: fMinutes(sum("low")) },
            {
              label: `Số ${stepName(step)} có bất thường`,
              value: `${bins.filter((b) => b.high + b.low).length}/${bins.length}`,
            },
          ]}
        />
      }
    >
      <Columns
        {...axisOf(bins, step)}
        series={[
          { name: "Cao hơn bình thường", color: HIGH, values: spent("high") },
          { name: "Thấp hơn bình thường", color: LOW, values: spent("low") },
        ]}
        stacked
        fmt={byHour ? f0 : f1}
        unit={byHour ? "phút" : "giờ"}
        ariaLabel={title}
      />
    </Card>
  )
}

/** Các biểu đồ thêm của tab Phân tích lưu lượng, theo đúng khoảng đang chọn. `night`: các đêm trong khoảng đó. */
export function FlowDays({ target, r, night }: { target: Target; r: Range; night?: Series }) {
  const d = useDays(target, r, "flow")
  const dma = "dma_id" in target
  if (d.q.isPending) return <Waiting title={N.daily(stepName(d.step))} height={200} />
  // Mỗi cột đã là một giờ thì bảng màu và nhịp trong ngày chỉ lặp lại hình đó.
  const byHour = d.step < DAY
  if (dma)
    return (
      <>
        <MeanCard d={d} dma />
        {!byHour && <HourlyFlowCard d={d} dma />}
        {night && <NightCard d={d} night={night} />}
      </>
    )
  return (
    <>
      {!byHour && <HeatCard d={d} quantity="flow" />}
      <MeanCard d={d} dma={false} />
      {!byHour && <HourlyFlowCard d={d} dma={false} />}
      {night && <NightOverCard night={night} />}
      {night && <NightShareCard d={d} night={night} />}
      <AbnormalCard d={d} />
    </>
  )
}

/* ---------------------------------------------------------------- áp lực của đồng hồ */

function PressureRangeCard({ d: { bins, step, busy } }: { d: DayData }) {
  const low = best(bins, (b) => b.min?.value ?? null, -1)
  const wide = best(bins, (b) => (b.max && b.min ? b.max.value - b.min.value : null), 1)
  const u = stepName(step)
  const title = N.pressureDaily(u)
  return (
    <Card
      title={title}
      busy={busy}
      stats={
        <PanelKpis
          items={[
            {
              label: `${cap(u)} thấp nhất`,
              value: f2(low?.min?.value),
              unit: "m",
              sub: low ? whenOf(low, step) : undefined,
            },
            {
              label: `${cap(u)} dao động nhiều nhất`,
              value: f2(wide?.max && wide.min ? wide.max.value - wide.min.value : null),
              unit: "m",
              sub: wide ? whenOf(wide, step) : undefined,
            },
          ]}
        />
      }
    >
      <Columns
        {...axisOf(bins, step)}
        series={[
          {
            name: N.max,
            lowName: N.min,
            color: TEAL,
            values: bins.map((b) => b.max?.value ?? null),
            low: bins.map((b) => b.min?.value ?? null),
          },
        ]}
        level={{ name: N.mean, color: INK, values: bins.map((b) => b.mean) }}
        unit="m"
        ariaLabel={title}
      />
    </Card>
  )
}

function HourlyPressureCard({ d: { days, busy } }: { d: DayData }) {
  const hs = hoursOf(days).map((x, h) => ({ ...x, h }))
  const top = best(hs, (x) => x.mean, 1)
  const low = best(hs, (x) => x.mean, -1)
  return (
    <Card
      title={N.hourly.pressure}
      busy={busy}
      stats={
        <PanelKpis
          items={[
            { label: "Giờ thường cao nhất", value: f2(top?.mean), unit: "m", sub: top ? HOURS[top.h] : undefined },
            { label: "Giờ thường thấp nhất", value: f2(low?.mean), unit: "m", sub: low ? HOURS[low.h] : undefined },
          ]}
        />
      }
    >
      <Columns
        labels={HOURS}
        titles={HOURS.map((_, h) => `${h}h – ${h + 1}h`)}
        fromStart
        series={[{ name: N.max, lowName: N.min, color: TEAL, values: hs.map((x) => x.max), low: hs.map((x) => x.min) }]}
        level={{ name: N.mean, color: INK, values: hs.map((x) => x.mean) }}
        unit="m"
        ariaLabel={N.hourly.pressure}
      />
    </Card>
  )
}

function SpreadCard({ d: { points, busy } }: { d: DayData }) {
  const x = spread(points)
  const name = (from: number) => (x && x.step < 1 ? f1(from) : String(Math.round(from)))
  const top = x && best(x.bins, (b) => b.share, 1)
  return (
    <Card
      title={N.pressureSpread}
      busy={busy}
      stats={
        <PanelKpis
          items={[
            {
              label: "Mức gặp nhiều nhất",
              value: top && x ? `${name(top.from)} – ${name(top.from + x.step)}` : "--",
              unit: "m",
              sub: top ? `${pct(top.share)} thời gian` : undefined,
            },
          ]}
        />
      }
    >
      <Columns
        labels={x?.bins.map((b) => name(b.from)) ?? []}
        titles={x?.bins.map((b) => `${name(b.from)} – ${name(b.from + x.step)} m`) ?? []}
        fromStart
        series={[{ name: "Phần thời gian", color: TEAL, values: x?.bins.map((b) => b.share) ?? [] }]}
        fmt={f1}
        unit="%"
        ariaLabel={N.pressureSpread}
      />
    </Card>
  )
}

/** Mỗi chấm một giờ: lưu lượng và áp lực cùng lúc của đồng hồ. Từ hai ngày thì ngày cuối có màu riêng. */
function PressureFlowCard({ code, r, d: { days, busy } }: { code: string; r: Range; d: DayData }) {
  const flow = useDays({ meter_code: code }, r, "flow")
  const { dots, last } = useMemo(() => {
    const q = new Map(flow.days.map((d) => [d.at, d.hours]))
    const dots = days.flatMap((d) =>
      d.hours.flatMap((p, h) => {
        const x = q.get(d.at)?.[h]
        return p == null || x == null ? [] : [{ x, y: p, title: `${h}h – ${h + 1}h ${fDate(d.at)}`, day: d.at }]
      }),
    )
    const last = dots.at(-1)?.day
    return { dots: dots.map(({ day, ...x }) => ({ ...x, group: day === last ? 1 : 0 })), last }
  }, [flow.days, days])
  if (flow.q.isPending) return <Waiting title={N.pressureFlow} height={240} />
  return (
    <Card title={N.pressureFlow} note="Mỗi chấm một giờ" busy={busy || flow.busy} empty={!dots.length}>
      <Scatter
        dots={dots}
        groups={[
          { name: "Các ngày trước", color: TEAL },
          { name: `Ngày ${fDate(last)}`, color: WEEKEND },
        ]}
        xName="Lưu lượng"
        yName="Áp lực"
        xUnit="m³/h"
        yUnit="m"
        ariaLabel={N.pressureFlow}
      />
    </Card>
  )
}

/** Các biểu đồ thêm của tab Phân tích áp lực (đồng hồ), theo đúng khoảng đang chọn. */
export function PressureDays({ code, r, d }: { code: string; r: Range; d: DayData }) {
  // Mỗi cột đã là một giờ thì bảng màu và nhịp trong ngày chỉ lặp lại hình đó.
  const byHour = d.step < DAY
  if (d.q.isPending) return <Waiting title={N.pressureDaily(stepName(d.step))} height={200} />
  return (
    <>
      {!byHour && <HeatCard d={d} quantity="pressure" />}
      <PressureRangeCard d={d} />
      {!byHour && <HourlyPressureCard d={d} />}
      <SpreadCard d={d} />
      <PressureFlowCard code={code} r={r} d={d} />
      <AbnormalCard d={d} />
    </>
  )
}

/* ---------------------------------------------------------------- cảnh báo của DMA */

/** Lưu lượng DMA so với mức bình thường từng giờ, từng ngày; lúc đang nghi rò rỉ tô màu nghi rò. */
export function OverCard({ dmaId, r }: { dmaId: string; r: Range }) {
  const { q, bins: all, step, busy } = useDays({ dma_id: dmaId }, r, "flow")
  const u = stepName(step)
  const title = N.over(u)
  if (q.isPending) return <Waiting title={title} height={200} />
  // Trước khi AI có mức bình thường thì chưa so được.
  const from = all.findIndex((b) => b.over != null)
  const bins = from < 0 ? [] : all.slice(from)
  const leaks = (q.data?.events ?? []).filter((e) => e.kind === "LEAK" && e.started_at)
  const inLeak = (b: Bin) =>
    leaks.some(
      (e) =>
        Date.parse(e.started_at as string) < Date.parse(b.end) &&
        (e.ended_at == null || Date.parse(e.ended_at) >= Date.parse(b.at)),
    )
  const top = best(bins, (b) => b.over, 1)
  const last = bins.filter((b) => b.over != null).at(-1)
  return (
    <Card
      title={title}
      busy={busy}
      empty={!bins.length}
      stats={
        <PanelKpis
          brief
          items={[
            {
              label: `${cap(u)} gần nhất`,
              value: fSigned(last?.over),
              unit: "m³/h",
              sub: last ? whenOf(last, step) : undefined,
            },
            {
              label: `${cap(u)} vượt nhiều nhất`,
              value: fSigned(top?.over),
              unit: "m³/h",
              sub: top ? whenOf(top, step) : undefined,
            },
          ]}
        />
      }
    >
      <Columns
        {...axisOf(bins, step)}
        series={[
          {
            name: "Chênh lệch",
            color: BLUE,
            values: bins.map((b) => b.over),
            colors: bins.map((b) => (inLeak(b) ? "var(--leak)" : undefined)),
          },
        ]}
        legend={[
          ...(bins.every(inLeak) ? [] : [{ color: BLUE, label: `${cap(u)} bình thường` }]),
          ...(bins.some(inLeak) ? [{ color: "var(--leak)", label: CHART_LEGEND.event }] : []),
        ]}
        extra={(i) => [{ label: "Lưu lượng trung bình", value: f2(bins[i].mean) }]}
        fmt={fSigned}
        unit="m³/h"
        ariaLabel={title}
      />
    </Card>
  )
}
