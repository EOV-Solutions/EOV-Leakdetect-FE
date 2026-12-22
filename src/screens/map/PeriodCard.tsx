/**
 * Khối "Lưu lượng theo khung giờ" của khung vùng và khung đồng hồ (tab Phân tích) trên màn Bản đồ /map:
 * một ngày theo 15 phút với dải khung giờ phía trên, dưới là bảng từng khung. Kết quả từng khung (tên, mức, chênh
 * lệch, trạng thái) đọc nguyên của AI qua GET /periods.
 */

import { useState } from "react"
import { usePeriods, useSeries } from "@/api/queries"
import type { PeriodSummary, Series, SeriesPoint } from "@/api/types"
import { DateInput } from "@/components/DateTimeInput"
import { IconButton } from "@/components/Icon"
import { type ChartBand, SeriesChart, SeriesLegend } from "@/components/SeriesChart"
import { Empty, QueryState } from "@/components/ui"
import { f1, fMinutes, fPct, fTime } from "@/core/format"
import { CHART_LEGEND, PERIOD_HEAD, PERIOD_INSUFFICIENT, PERIOD_STATUS } from "@/core/labels"

const DAY = 86400e3
const MIN15 = 15 * 60e3
const vnDay = (ms: number) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
const dayMs = (d: string) => new Date(`${d}T00:00:00+07:00`).getTime()

/** Chuỗi để vẽ khối này: chỉ thực tế so với mức và khoảng bình thường; ngưỡng cố định, thời gian nghi rò rỉ xem ở
 * biểu đồ lưu lượng bên trên. Đủ 96 khung của ngày: khung chưa có dòng nào (chưa tới, hoặc trước số đo đầu) để trống,
 * không tô thiếu dữ liệu. */
function fullDay(s: Series, start: number): Series {
  if (!s.points.length) return s
  const byTs = new Map(s.points.map((p) => [Date.parse(p.ts), p]))
  const points: SeriesPoint[] = []
  for (let t = start; t < start + DAY; t += MIN15)
    points.push({
      ...(byTs.get(t) ?? {
        ts: new Date(t).toISOString(),
        value: null,
        normal: null,
        lower: null,
        upper: null,
        ref_normal: null,
        is_anomaly: false,
        event_code: null,
        enough_data: true,
      }),
      fixed_lower: null,
      fixed_upper: null,
    })
  return { ...s, points, events: [], fixed_lower: null, fixed_upper: null }
}

const TONE: Record<PeriodSummary["status"], ChartBand["tone"]> = {
  HIGH: "high",
  LOW: "low",
  NORMAL: "none",
  INSUFFICIENT: "off",
  EXCLUDED: "off",
}

/** `lastMs`: thời điểm cuối của khoảng đang xem. */
export function PeriodCard({
  target,
  lastMs,
}: {
  target: { meter_code: string } | { dma_id: string }
  lastMs: number
}) {
  const [pick, setPick] = useState<{ day: string; base: string } | null>(null)
  const [active, setActive] = useState<string | null>(null)
  // Mới sang ngày chưa được 6 giờ thì hiện ngày trước, để có đủ khung mà xem.
  const base = vnDay(lastMs - 6 * 3600e3)
  // Đổi khoảng xem ở thanh trên thì theo ngày cuối của khoảng mới.
  const day = pick?.base === base ? pick.day : base
  const today = vnDay(Date.now())
  const start = dayMs(day)
  const go = (d: string) => {
    if (d) setPick({ day: d, base })
  }

  const s = useSeries({
    ...target,
    grain: "15m",
    from: new Date(start).toISOString(),
    to: new Date(start + DAY).toISOString(),
  })
  const periods = usePeriods({ ...target, date: day })
  const bands = (periods.data ?? []).map((p) => ({
    key: p.period_start,
    from: Date.parse(p.period_start),
    to: Date.parse(p.period_end),
    name: p.period_name,
    tone: TONE[p.status],
  }))

  return (
    <section className="ccard pcard">
      <header>
        <h4>{PERIOD_HEAD.title}</h4>
        <span className="pday">
          <IconButton icon="chevLeft" label="Ngày trước" size={15} onClick={() => go(vnDay(start - DAY))} />
          <DateInput required ariaLabel="Ngày" value={day} max={today} onChange={go} />
          <IconButton
            icon="chevRight"
            label="Ngày sau"
            size={15}
            disabled={day >= today}
            onClick={() => go(vnDay(start + DAY))}
          />
        </span>
      </header>
      <QueryState q={s}>
        {(raw) => {
          const x = fullDay(raw, start)
          return (
            <>
              <SeriesChart
                series={x}
                height={250}
                bands={bands}
                activeBand={active}
                onHoverBand={setActive}
                ariaLabel={PERIOD_HEAD.title}
              />
              <SeriesLegend series={x} />
            </>
          )
        }}
      </QueryState>
      <QueryState q={periods}>
        {(list) => {
          // Khung qua nửa đêm thuộc ngày bắt đầu: bảng chỉ có khung bắt đầu trong ngày.
          const rows = list.filter((p) => Date.parse(p.period_start) >= start)
          return rows.length ? <PeriodTable rows={rows} active={active} onActive={setActive} /> : <Empty />
        }}
      </QueryState>
    </section>
  )
}

function PeriodTable({
  rows,
  active,
  onActive,
}: {
  rows: PeriodSummary[]
  active: string | null
  onActive: (key: string | null) => void
}) {
  // Thanh so sánh của mọi khung dùng chung một thang.
  const all = rows.flatMap((p) => [p.lower, p.upper, p.value, p.normal]).filter((v) => v != null)
  const lo = Math.min(0, ...all)
  const hi = Math.max(1, ...all)
  const at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`
  return (
    <table className="ptab">
      <thead>
        <tr>
          <th>{PERIOD_HEAD.period}</th>
          <th className="pbar" aria-label={CHART_LEGEND.band} />
          <th>
            {CHART_LEGEND.normal} <small>m³/h</small>
          </th>
          <th>
            {CHART_LEGEND.value} <small>m³/h</small>
          </th>
          <th>{PERIOD_HEAD.deviation}</th>
          <th>{PERIOD_HEAD.anomaly}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr
            key={p.period_start}
            className={p.period_start === active ? "on" : undefined}
            onPointerEnter={() => onActive(p.period_start)}
            onPointerLeave={() => onActive(null)}
          >
            <td>
              <b>{p.period_name}</b>
              <small>
                {fTime(p.period_start)}–{fTime(p.period_end)}
              </small>
            </td>
            <td className="pbar">
              <span className="pb">
                {p.lower != null && p.upper != null && (
                  <i className="pb-r" style={{ left: at(p.lower), right: `calc(100% - ${at(p.upper)})` }} />
                )}
                {p.normal != null && <i className="pb-n" style={{ left: at(p.normal) }} />}
                {p.value != null && <i className={`pb-v ${TONE[p.status]}`} style={{ left: at(p.value) }} />}
              </span>
            </td>
            <td>{f1(p.normal)}</td>
            <td>
              <b>{f1(p.value)}</b>
            </td>
            <td>
              <Result p={p} />
            </td>
            <td className={p.anomaly_minutes ? "bad" : "mute"}>{fMinutes(p.anomaly_minutes)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Chênh lệch và trạng thái của một khung. */
function Result({ p }: { p: PeriodSummary }) {
  if (p.status === "INSUFFICIENT")
    return <small>{p.value == null ? PERIOD_INSUFFICIENT.value : PERIOD_INSUFFICIENT.normal}</small>
  if (p.status === "EXCLUDED")
    return (
      <span className="pex">
        <small>{PERIOD_STATUS.EXCLUDED.label}</small>
        {p.note && <small>{p.note}</small>}
      </span>
    )
  if (p.status === "NORMAL") return <b>{fPct(p.deviation_pct)}</b>
  return (
    <span className={`tag ${PERIOD_STATUS[p.status].tag}`}>
      {PERIOD_STATUS[p.status].label} {fPct(p.deviation_pct)}
    </span>
  )
}
