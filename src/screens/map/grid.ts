import { useRef } from "react"
import type { Series, SeriesPoint } from "@/api/types"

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

/** Chuỗi 15 phút với đủ mọi khung trong [fromMs, toMs): mỗi khung một giá trị, không gộp, không nối qua chỗ trống. */
export function onFrames(s: Series, fromMs: number, toMs: number): Series {
  const start = Math.floor(fromMs / MIN15) * MIN15
  return onGrid(
    s,
    Array.from({ length: Math.max(0, Math.ceil((toMs - start) / MIN15)) }, (_, i) => start + i * MIN15),
  )
}

/** Đổi khoảng xem thì số cũ còn giữ tới khi có số mới: trả khoảng của chính số đang có, để vẽ đúng trục của nó. */
export function useShown<T>(q: { isPlaceholderData: boolean }, v: T): T {
  const kept = useRef(v)
  if (!q.isPlaceholderData) kept.current = v
  return kept.current
}
