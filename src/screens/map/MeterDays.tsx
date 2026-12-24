/**
 * Khung DMA, tab Đồng hồ (màn Bản đồ /map): số chính của tab, áp lực thấp nhất mỗi giờ,
 * tỷ lệ đầy đủ dữ liệu của các đồng hồ. Khung đồng hồ, tab Thông tin: tỷ lệ của đồng hồ đó.
 */

import { useMemo } from "react"
import { useReadingsOf } from "@/api/queries"
import type { Meter, Reading, Series, SeriesPoint } from "@/api/types"
import { Columns } from "@/components/Columns"
import { HeatGrid, HeatScale } from "@/components/HeatGrid"
import { Swatches } from "@/components/plot"
import { SeriesChart } from "@/components/SeriesChart"
import { Empty } from "@/components/ui"
import { f0, f1, f2, fDateTime, fTime } from "@/core/format"
import { PANEL_CHART as N } from "@/core/labels"
import { ChartCard, Waiting } from "./card"
import type { Range } from "./charts"
import { axisOf } from "./DayCharts"
import { iso, onReadingFrames, readingSeries, useShown } from "./grid"
import { PanelKpis } from "./PanelKpis"
import { average, HOUR, type Plan, planOf, spanOf, stepName, stepsOf } from "./stats"

const FRAME = 15 * 60e3
const COVER = "var(--pipe)"
const LOWEST = N.lowest("giờ")
const pct = (v: number | null | undefined) => (v == null ? "--" : `${f1(v)}%`)

interface HourLow {
  at: string
  end: string
  min: number | null
}

/** Số thấp nhất của từng giờ, trên những khung có số; giờ không có khung nào thì trống. */
function hourLows(points: SeriesPoint[], plan: Plan): HourLow[] {
  const out = stepsOf(plan).map((t): HourLow => ({ at: iso(t), end: iso(t + HOUR), min: null }))
  for (const p of points) {
    const x = out[Math.floor((Date.parse(p.ts) - plan.from) / HOUR)]
    if (x && p.value != null && (x.min == null || p.value < x.min)) x.min = p.value
  }
  return out
}

/** Mỗi điểm một giờ. */
const hourly = (bins: HourLow[], values: (number | null)[]): Series => {
  const s = readingSeries({ ts: bins.map((b) => b.at), rows: [] }, "p")
  return { ...s, points: s.points.map((p, i) => ({ ...p, value: values[i] })) }
}

/** Mỗi cột của `plan` có bao nhiêu khung 15 phút đủ cả lưu lượng và áp lực. */
function coverage(rows: Reading[], plan: Plan) {
  const out = stepsOf(plan).map(() => 0)
  for (const x of rows) {
    const i = Math.floor((Date.parse(x.ts) - plan.from) / plan.step)
    if (x.q != null && x.p != null && i >= 0 && i < out.length) out[i]++
  }
  return out
}

/** "44/96 (46%)" */
const ofAll = (n: number, all: number) => `${n}/${all} (${f0((n / all) * 100)}%)`

/* ---------------------------------------------------------------- khung DMA */

/** Số chính của tab Đồng hồ, theo khoảng đang xem: chỉ có khi DMA từ hai đồng hồ. */
export function MetersKpis({ meters, r }: { meters: Meter[]; r: Range }) {
  const q = useReadingsOf(
    useMemo(() => meters.map((m) => m.meter_code), [meters]),
    r.from,
    r.to,
  )
  if (q.isPending || q.isError || meters.length < 2) return null
  const grids = q.rows.map((rows) => onReadingFrames(rows, r.fromMs, r.toMs))
  let gap: { v: number; ts: string } | null = null
  for (let i = 0; i < grids[0].ts.length; i++) {
    const ps = grids.flatMap((f) => f.rows[i]?.p ?? [])
    const v = Math.max(...ps) - Math.min(...ps)
    if (ps.length === grids.length && (!gap || v > gap.v)) gap = { v, ts: grids[0].ts[i] }
  }
  return (
    <PanelKpis
      tab
      brief
      items={[{ label: "Chênh áp lớn nhất", value: f2(gap?.v), unit: "m", sub: gap ? fDateTime(gap.ts) : undefined }]}
    />
  )
}

/** Các biểu đồ theo giờ, theo ngày của mọi đồng hồ trong DMA, theo đúng khoảng đang chọn. */
export function MetersDays({ meters, r, colors }: { meters: Meter[]; r: Range; colors: Map<string, string> }) {
  const w = spanOf(r)
  const q = useReadingsOf(
    useMemo(() => meters.map((m) => m.meter_code), [meters]),
    iso(w.from),
    iso(w.to),
  )
  const { fromMs, toMs, lastMs } = useShown(q, r)
  // biome-ignore lint/correctness/useExhaustiveDependencies: q.rows là mảng mới mỗi lần vẽ, theo dấu các mảng bên trong
  const { plan, bins, cover } = useMemo(() => {
    const shown = { fromMs, toMs, lastMs }
    const plan = planOf(shown)
    const span = spanOf(shown)
    const ps = q.rows.map((rows) => readingSeries(onReadingFrames(rows, span.from, span.to), "p").points)
    return {
      plan,
      // Áp lực thấp nhất luôn theo giờ, dù khoảng dài.
      bins: ps.map((x) => hourLows(x, planOf(shown, HOUR))),
      cover: q.rows.map((rows) => coverage(rows, plan)),
    }
  }, [...q.rows, fromMs, toMs, lastMs])
  const u = stepName(plan.step)
  if (!meters.length || q.isError) return null
  if (q.isPending) return <Waiting title={LOWEST} height={200} />
  const color = (m: Meter) => colors.get(m.meter_code) ?? "var(--off)"
  const busy = q.isPlaceholderData
  if (!bins[0].length) return null
  const axis = axisOf(
    stepsOf(plan).map((t) => ({ at: iso(t), end: iso(t + plan.step) })),
    plan.step,
  )
  const lines = bins.map((bs) => bs.map((b) => b.min))
  const frames = plan.step / FRAME

  const lows = bins.flatMap((bs, i) => bs.flatMap((b) => (b.min == null ? [] : [{ value: b.min, b, m: meters[i] }])))
  const lowest = lows.reduce<(typeof lows)[number] | null>((a, x) => (!a || x.value < a.value ? x : a), null)

  return (
    <>
      <ChartCard
        title={LOWEST}
        busy={busy}
        stats={
          <PanelKpis
            brief
            items={[
              {
                label: "Áp lực thấp nhất",
                value: f2(lowest?.value),
                unit: "m",
                sub: lowest ? `${fDateTime(lowest.b.at)} – ${fTime(lowest.b.end)}` : undefined,
                of: meters.length > 1 ? lowest?.m.name : undefined,
              },
            ]}
          />
        }
      >
        {plan.step === HOUR ? (
          <Columns
            {...axisOf(bins[0], HOUR)}
            series={meters.map((m, i) => ({ name: m.name, color: color(m), values: lines[i] }))}
            legend={meters.map((m) => ({ color: color(m), label: m.name }))}
            unit="m"
            ariaLabel={LOWEST}
          />
        ) : (
          // Hàng trăm giờ thì cột mảnh quá: mỗi đồng hồ một đường, vẫn mỗi điểm một giờ.
          <>
            <Swatches items={meters.map((m) => ({ color: color(m), label: m.name }))} />
            <SeriesChart
              series={hourly(bins[0], lines[0])}
              height={200}
              grow
              plain
              peers
              valueLabel={meters[0].name}
              valueColor={color(meters[0])}
              extraLines={meters
                .slice(1)
                .map((m, i) => ({ id: m.meter_code, name: m.name, values: lines[i + 1], color: color(m) }))}
              ariaLabel={LOWEST}
            />
          </>
        )}
      </ChartCard>
      <ChartCard title={N.coverage} busy={busy} legend={<HeatScale color={COVER} lo={0} hi={100} fmt={f0} unit="%" />}>
        <HeatGrid
          rows={meters.map((m) => m.name)}
          cols={axis.labels}
          time={axis.time}
          values={cover.map((ns) => ns.map((n) => (n / frames) * 100))}
          bare
          color={COVER}
          lo={0}
          hi={100}
          fmt={f0}
          unit="%"
          cell={22}
          left={128}
          title={(i, k) => `${meters[i].name}, ${axis.titles[k]}`}
          name={N.frames(u)}
          text={(m, k) => ofAll(cover[m][k], frames)}
          ariaLabel={N.coverage}
        />
      </ChartCard>
    </>
  )
}

/* ---------------------------------------------------------------- khung đồng hồ */

/** Tab Thông tin của đồng hồ: mỗi giờ, mỗi ngày bao nhiêu thời điểm có đủ lưu lượng và áp lực, trong khoảng đang chọn. */
export function CoverageCard({ code, r }: { code: string; r: Range }) {
  const w = spanOf(r)
  const q = useReadingsOf([code], iso(w.from), iso(w.to))
  const plan = planOf(useShown(q, r))
  if (q.isPending) return <Waiting title={N.coverage} height={150} />
  const all = plan.step / FRAME
  const have = coverage(q.rows[0], plan)
  const cover = have.map((n) => (n / all) * 100)
  const axis = axisOf(
    stepsOf(plan).map((t) => ({ at: iso(t), end: iso(t + plan.step) })),
    plan.step,
  )
  const u = stepName(plan.step)
  const whole = cover.filter((v) => v >= 90).length
  return (
    <ChartCard
      title={N.coverage}
      busy={q.isPlaceholderData}
      stats={
        <PanelKpis
          items={[
            { label: N.mean, value: pct(average(cover.map((value) => ({ value })))) },
            { label: `Số ${u} đủ từ 90%`, value: `${whole}/${cover.length}` },
          ]}
        />
      }
    >
      {have.length ? (
        <Columns
          {...axis}
          series={[
            {
              name: N.frames(u),
              text: (i) => ofAll(have[i], all),
              color: "var(--pipe)",
              values: cover,
              colors: cover.map((v) => (v < 90 ? "var(--ochre)" : undefined)),
            },
          ]}
          fmt={f0}
          unit="%"
          height={140}
          ariaLabel={N.coverage}
        />
      ) : (
        <Empty />
      )}
    </ChartCard>
  )
}
