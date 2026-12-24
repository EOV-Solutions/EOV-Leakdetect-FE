import { useRef } from "react"
import type { Reading, Series, SeriesPoint } from "@/api/types"

/** Xếp chuỗi lên đúng các mốc thời gian đã cho. Mốc không có dòng nào thì để trống. */
export function onGrid(s: Series, times: number[]): Series {
  const byTs = new Map(s.points.map((p) => [Date.parse(p.ts), p]))
  return {
    ...s,
    points: times.map(
      (t): SeriesPoint =>
        byTs.get(t) ?? {
          ts: new Date(t).toISOString(),
          value: null,
          normal: null,
          lower: null,
          upper: null,
          ref_normal: null,
          is_anomaly: false,
          event_code: null,
          enough_data: false,
        },
    ),
  }
}

const MIN15 = 15 * 60e3
const HOUR = 3600e3
const DAY = 24 * HOUR
const VN_OFF = 7 * 3600e3

export const iso = (ms: number) => new Date(ms).toISOString()

/** Đầu khung theo giờ VN. */
export const floorTo = (ms: number, step: number) => Math.floor((ms + VN_OFF) / step) * step - VN_OFF

/** Chuỗi 15 phút với đủ mọi khung trong [fromMs, toMs): mỗi khung một giá trị, không gộp, không nối qua chỗ trống. */
export function onFrames(s: Series, fromMs: number, toMs: number): Series {
  const start = Math.floor(fromMs / MIN15) * MIN15
  return onGrid(
    s,
    Array.from({ length: Math.max(0, Math.ceil((toMs - start) / MIN15)) }, (_, i) => start + i * MIN15),
  )
}

/**
 * Chuỗi ban đêm với đủ mọi đêm (01:00 – 05:00, ts là 00:00 của ngày đó) có phần nằm trong khoảng đang xem;
 * đêm không có số thì trống, đêm chưa qua hết thì chưa có.
 */
export function onNights(s: Series, r: { fromMs: number; toMs: number; lastMs: number }): Series {
  const have = new Set(s.points.map((p) => Date.parse(p.ts)))
  const known = Math.max(r.toMs, r.lastMs)
  const times: number[] = []
  for (let t = floorTo(r.fromMs, DAY); t + HOUR < r.toMs; t += DAY)
    if (t + 5 * HOUR > r.fromMs && (have.has(t) || t + 5 * HOUR <= known)) times.push(t)
  return onGrid(s, times)
}

/** Số đo gốc xếp vào đủ mọi khung 15 phút trong [fromMs, toMs); khung không có số thì trống. */
export function onReadingFrames(rs: Reading[], fromMs: number, toMs: number) {
  const by = new Map(rs.map((x) => [Date.parse(x.ts), x]))
  const ts: string[] = []
  const rows: (Reading | undefined)[] = []
  for (let t = Math.floor(fromMs / MIN15) * MIN15; t < toMs; t += MIN15) {
    ts.push(new Date(t).toISOString())
    rows.push(by.get(t))
  }
  return { ts, rows }
}

/** Chuỗi số đo để vẽ: lưu lượng thuận hoặc áp lực, không có mức bình thường. */
export function readingSeries(g: ReturnType<typeof onReadingFrames>, key: "q" | "p"): Series {
  return {
    meter_code: null,
    dma_id: null,
    grain: "15m",
    quantity: key === "p" ? "pressure" : "flow",
    source: "readings",
    unit: key === "p" ? "m" : "m³/h",
    fixed_lower: null,
    fixed_upper: null,
    points: g.ts.map((ts, i) => ({
      ts,
      value: g.rows[i]?.[key] ?? null,
      normal: null,
      lower: null,
      upper: null,
      ref_normal: null,
      is_anomaly: false,
      event_code: null,
      enough_data: !!g.rows[i],
    })),
    op_log_spans: [],
    events: [],
  }
}

/** Đổi khoảng xem thì số cũ còn giữ tới khi có số mới: trả khoảng của chính số đang có, để vẽ đúng trục của nó. */
export function useShown<T>(q: { isPlaceholderData: boolean }, v: T): T {
  const kept = useRef(v)
  if (!q.isPlaceholderData) kept.current = v
  return kept.current
}
