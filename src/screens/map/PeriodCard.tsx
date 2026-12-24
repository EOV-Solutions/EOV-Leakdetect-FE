/**
 * Khối "Lưu lượng theo khung giờ" (khung vùng và khung đồng hồ, tab Phân tích) và "Áp lực theo khung giờ" (chỉ
 * khung đồng hồ) trên màn Bản đồ /map: một ngày theo 15 phút với
 * thanh khung giờ phía trên, dưới là bảng từng khung. Chỉ hiện hai khung cao điểm (chốt 22/12). Kết quả từng khung (tên, mức, chênh
 * lệch, trạng thái) đọc nguyên của AI qua GET /periods.
 */

import { Fragment, useState } from "react"
import { usePeriods, useSeries } from "@/api/queries"
import type { PeriodSummary, Series } from "@/api/types"
import { DateInput } from "@/components/DateTimeInput"
import { IconButton } from "@/components/Icon"
import { type ChartBand, range, SeriesChart, SeriesLegend } from "@/components/SeriesChart"
import { Empty, QueryState } from "@/components/ui"
import { f2, fMinutes, fPct, fTime } from "@/core/format"
import { CHART_LEGEND, PERIOD_HEAD, PERIOD_INSUFFICIENT, PERIOD_STATUS } from "@/core/labels"
import { onFrames, useShown } from "./grid"

const DAY = 86400e3
const vnDay = (ms: number) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
const dayMs = (d: string) => new Date(`${d}T00:00:00+07:00`).getTime()

/** Chuỗi để vẽ khối này: chỉ thực tế so với mức và khoảng bình thường; ngưỡng cố định, thời gian nghi rò rỉ xem ở
 * biểu đồ theo thời gian bên trên. Đủ 96 khung 15 phút của ngày. */
function fullDay(s: Series, start: number): Series {
  if (!s.points.length) return s
  const x = onFrames(s, start, start + DAY)
  return {
    ...x,
    points: x.points.map((p) => ({ ...p, fixed_lower: null, fixed_upper: null })),
    events: [],
    fixed_lower: null,
    fixed_upper: null,
  }
}

const isPeak = (p: PeriodSummary) => p.period.endsWith("_PEAK")

const TONE: Record<PeriodSummary["status"], ChartBand["tone"]> = {
  HIGH: "high",
  LOW: "low",
  NORMAL: "none",
  INSUFFICIENT: "off",
  EXCLUDED: "off",
}

/** Ngày đang xem của các khối theo khung giờ, trong khoảng đang chọn; lưu lượng và áp lực dùng chung. */
export function useDayPick(r: { fromMs: number; toMs: number; lastMs: number }) {
  const [pick, setPick] = useState<{ day: string; base: string } | null>(null)
  const min = vnDay(r.fromMs)
  const last = vnDay(r.toMs - 1)
  // Mở sẵn ngày cuối đã có số. Mới sang ngày chưa được 6 giờ thì hiện ngày trước, để có đủ khung mà xem.
  const until = Math.min(r.toMs, r.lastMs) - 1
  const early = vnDay(until - 6 * 3600e3)
  const base = early >= min ? early : vnDay(Math.max(until, r.fromMs))
  // Đổi khoảng xem ở thanh trên thì theo ngày cuối của khoảng mới.
  const kept = pick?.base === base && pick.day >= min && pick.day <= last
  return { day: kept ? pick.day : base, min, max: last, go: (d: string) => d && setPick({ day: d, base }) }
}

export function PeriodCard({
  target,
  quantity = "flow",
  dayPick: { day, min, max, go },
}: {
  target: { meter_code: string } | { dma_id: string }
  quantity?: "flow" | "pressure"
  dayPick: ReturnType<typeof useDayPick>
}) {
  const [active, setActive] = useState<string | null>(null)
  const start = dayMs(day)
  const title = PERIOD_HEAD.title[quantity]

  const s = useSeries({
    ...target,
    grain: "15m",
    quantity,
    from: new Date(start).toISOString(),
    to: new Date(start + DAY).toISOString(),
  })
  const periods = usePeriods({ ...target, date: day, quantity })
  const busy = s.isPlaceholderData || periods.isPlaceholderData
  // Ngày của số đang hiện: khác ngày đang chọn khi số mới chưa về.
  const chartStart = useShown(s, start)
  const tableStart = useShown(periods, start)
  const inChart = (p: PeriodSummary) =>
    isPeak(p) && Date.parse(p.period_end) > chartStart && Date.parse(p.period_start) < chartStart + DAY
  const bands = (periods.data ?? []).filter(inChart).map((p) => ({
    key: p.period_start,
    from: Date.parse(p.period_start),
    to: Date.parse(p.period_end),
    name: p.period_name,
    // Có số mà chưa có mức bình thường thì không phải thiếu dữ liệu: để như khung thường.
    tone: p.status === "INSUFFICIENT" && p.value != null ? ("none" as const) : TONE[p.status],
  }))

  return (
    <section className={`ccard pcard${busy ? " busy" : ""}`}>
      <header>
        <h4>{title}</h4>
        <span className="pday">
          <IconButton
            icon="chevLeft"
            label="Ngày trước"
            size={15}
            disabled={day <= min}
            onClick={() => go(vnDay(start - DAY))}
          />
          <DateInput bare required ariaLabel="Ngày" value={day} min={min} max={max} onChange={go} />
          <IconButton
            icon="chevRight"
            label="Ngày sau"
            size={15}
            disabled={day >= max}
            onClick={() => go(vnDay(start + DAY))}
          />
        </span>
      </header>
      <QueryState q={s} height={250}>
        {(raw) => {
          const x = fullDay(raw, chartStart)
          return (
            <>
              <SeriesChart
                series={x}
                height={250}
                grow
                bands={bands}
                activeBand={active}
                onHoverBand={setActive}
                ariaLabel={title}
              />
              <SeriesLegend series={x} />
            </>
          )
        }}
      </QueryState>
      <QueryState q={periods}>
        {(list) => {
          // Khung qua nửa đêm thuộc ngày bắt đầu: bảng chỉ có khung bắt đầu trong ngày.
          const rows = list.filter((p) => isPeak(p) && Date.parse(p.period_start) >= tableStart)
          return rows.length ? (
            <PeriodTable rows={rows} quantity={quantity} active={active} onActive={setActive} />
          ) : (
            <Empty />
          )
        }}
      </QueryState>
    </section>
  )
}

function PeriodTable({
  rows,
  quantity,
  active,
  onActive,
}: {
  rows: PeriodSummary[]
  quantity: "flow" | "pressure"
  active: string | null
  onActive: (key: string | null) => void
}) {
  const flow = quantity === "flow"
  const unit = flow ? "m³/h" : "m"
  return (
    <table className="ptab">
      <thead>
        <tr>
          <th>{PERIOD_HEAD.period}</th>
          <th>
            {CHART_LEGEND.band} <small>{unit}</small>
          </th>
          <th>
            {CHART_LEGEND.normal} <small>{unit}</small>
          </th>
          <th>
            {flow ? CHART_LEGEND.value : CHART_LEGEND.pressure} <small>{unit}</small>
          </th>
          <th>{PERIOD_HEAD.deviation}</th>
          <th>{PERIOD_HEAD.anomaly}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <Fragment key={p.period_start}>
            <tr
              className={`${p.period_start === active ? "on" : ""}${noteOf(p) ? " noted" : ""}`}
              onPointerEnter={() => onActive(p.period_start)}
              onPointerLeave={() => onActive(null)}
            >
              <td>
                <b>{p.period_name}</b>
                <small>
                  {fTime(p.period_start)}–{fTime(p.period_end)}
                </small>
              </td>
              <td className="prange">{range(p.lower, p.upper)}</td>
              <td>{f2(p.normal)}</td>
              <td>
                <b>{f2(p.value)}</b>
              </td>
              <td>
                <Result p={p} />
              </td>
              <td className={p.anomaly_minutes && p.status !== "EXCLUDED" ? "bad" : "mute"}>
                {fMinutes(p.anomaly_minutes)}
              </td>
            </tr>
            {noteOf(p) && (
              <tr className={`pnote${p.period_start === active ? " on" : ""}`}>
                <td colSpan={6}>{noteOf(p)}</td>
              </tr>
            )}
          </Fragment>
        ))}
      </tbody>
    </table>
  )
}

/** Lý do AI không đánh giá khung, ghi ở dòng riêng bên dưới (câu dài, không vừa ô). */
const noteOf = (p: PeriodSummary) =>
  p.status === "EXCLUDED" ? [PERIOD_STATUS.EXCLUDED.label, p.note].filter(Boolean).join(" · ") : null

/** Chênh lệch và trạng thái của một khung. */
function Result({ p }: { p: PeriodSummary }) {
  if (p.status === "INSUFFICIENT" && p.value == null) return <small>{PERIOD_INSUFFICIENT}</small>
  if (p.status === "INSUFFICIENT" || p.status === "EXCLUDED") return "--"
  if (p.status === "NORMAL") return <b>{fPct(p.deviation_pct)}</b>
  return (
    <span className={`tag ${PERIOD_STATUS[p.status].tag}`}>
      {PERIOD_STATUS[p.status].label} {fPct(p.deviation_pct)}
    </span>
  )
}
