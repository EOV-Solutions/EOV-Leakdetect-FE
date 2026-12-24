/**
 * Biểu đồ chuỗi phân tích (vẽ SVG như chart() của demo).
 * Hiện: số đo, mức bình thường, dải bình thường (lower–upper), ngưỡng cố định (nếu có), chấm đỏ bất thường,
 * đoạn xám thiếu dữ liệu, đoạn cam nghi rò rỉ (event_code), đoạn vàng nhật ký vận hành.
 *
 *   const q = useSeries({ meter_code: "70101", grain: "night", from, to })
 *   <QueryState q={q}>{(s) => <><SeriesChart series={s} /><SeriesLegend series={s} /></>}</QueryState>
 */

import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import type { Series, SeriesEvent, SeriesPoint } from "@/api/types"
import { f1, f2, fDate, fDateTime, fDateTimeY, round2 } from "@/core/format"
import { CHART_LEGEND } from "@/core/labels"
import { nice, sharedUnit, tall, withUnit } from "./plot"
import { Legend } from "./ui"

export interface ExtraLine {
  /** Khoá khi nhiều đường trùng tên. */
  id?: string
  name: string
  values: (number | null)[]
  color: string
  dash?: boolean
}

/** Khung giờ trên thanh phía trên vùng vẽ. */
export interface ChartBand {
  key: string
  from: number
  to: number
  name: string
  tone: "high" | "low" | "off" | "none"
}

/** Khoảng đang xem theo chỉ số điểm; null = cả chuỗi. */
export type ChartRange = [number, number] | null

export interface SeriesChartProps {
  series: Series
  height?: number
  /** Khung rộng thì cao lên theo (màn Bản đồ). */
  grow?: boolean
  /** Ẩn mức bình thường và dải (ví dụ biểu đồ áp lực). */
  plain?: boolean
  /** Chỉ tô đoạn nghi rò rỉ của các mã này; không truyền thì tô mọi đoạn nghi rò rỉ. */
  eventCodes?: string[]
  /** Đường thêm cùng trục, cùng số điểm với series.points. */
  extraLines?: ExtraLine[]
  /** Các đường ngang hàng (mỗi đồng hồ một đường): chỉ coi là thiếu dữ liệu khi mọi đường đều trống. */
  peers?: boolean
  /** Vạch dọc tại thời điểm này (ví dụ bắt đầu nghi rò rỉ). */
  markTs?: string | null
  /** Thời điểm đang trỏ ở biểu đồ khác cùng trục thời gian: vạch mảnh và chấm trên đường số đo. */
  syncTs?: string | null
  /** Khoảng phóng to dùng chung giữa các biểu đồ cùng điểm thời gian; không truyền thì mỗi biểu đồ một khoảng. */
  view?: ChartRange
  onView?: (v: ChartRange) => void
  /** Bấm vào một điểm. */
  onPick?: (index: number) => void
  ariaLabel?: string
  /** Tên đường số đo (mặc định "Số đo"). */
  valueLabel?: string
  /** Màu đường số đo (mặc định màu chữ). */
  valueColor?: string
  /** Tô lớp màu nhạt chuyển dần dưới đường số đo. */
  area?: boolean
  /** Khung giờ: dải tên phía trên, nền nhạt cho khung cao, thấp. */
  bands?: ChartBand[]
  /** Khung đang trỏ ở nơi khác (bảng), tô đậm hơn. */
  activeBand?: string | null
  onHoverBand?: (key: string | null) => void
  /** Rê chuột: báo thời điểm của điểm đang trỏ (null khi rời), để biểu đồ khác vẽ vạch cùng chỗ. */
  onHoverTs?: (ts: string | null) => void
}

const NO_LINES: ExtraLine[] = []

const L = 44
const R = 18
const T0 = 14
/** Chiều cao thanh khung giờ. */
const LANE_H = 22
/** Đáy: một tầng nhãn; hai tầng (giờ, dải ngày). */
const B1 = 22
const B2 = 42
/** Cỡ ô rê chuột, để không tràn khỏi màn. */
const TIP_W = 240
const TIP_H = 215
const HOUR = 3600e3
const DAY = 86400e3
const VN_OFF = 7 * HOUR
const HOUR_STEPS = [0.25, 0.5, 1, 2, 3, 6, 12]
/** Phóng to tối đa: còn ít nhất chừng này điểm trên trục. */
const MIN_SPAN = 6

/** Đoạn nghi rò rỉ của AI, theo mã. Loại khác (đã giải thích, lỗi số đo) không hiện trên biểu đồ. */
const LEAK_COLOR = "var(--leak)"
const leaksOf = (series: Series): Map<string, SeriesEvent> =>
  new Map((series.events ?? []).filter((e) => e.kind === "LEAK").map((e) => [e.event_code, e]))

/** Các đoạn liên tiếp thoả điều kiện: [i0, i1]. */
function spans(n: number, test: (i: number) => boolean) {
  const out: [number, number][] = []
  for (let i = 0; i < n; i++) {
    if (!test(i)) continue
    const last = out[out.length - 1]
    if (last && last[1] === i - 1) last[1] = i
    else out.push([i, i])
  }
  return out
}

/** Trục thời gian hai tầng: mốc giờ (nếu có bước giờ) và dải ngày có vạch ngăn; vạch ngày mờ trong vùng vẽ. */
export function TimeAxis({
  t0,
  t1,
  hourStep,
  xAt,
  top,
  h,
  plotTop,
}: {
  t0: number
  t1: number
  hourStep: number | null
  xAt: (t: number) => number
  top: number
  h: number
  plotTop: number
}) {
  const hh = (t: number) => {
    const m = (((t + VN_OFF) % DAY) + DAY) % DAY
    return `${String(Math.floor(m / HOUR)).padStart(2, "0")}:${String(Math.floor((m % HOUR) / 60e3)).padStart(2, "0")}`
  }
  const dd = (t: number) => {
    const d = new Date(t + VN_OFF)
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`
  }
  const times: number[] = []
  if (hourStep) {
    const st = hourStep * HOUR
    for (let t = Math.ceil((t0 + VN_OFF) / st) * st - VN_OFF; t <= t1; t += st) times.push(t)
  }
  const days: { s: number; e: number; d: number }[] = []
  for (let d = Math.floor((t0 + VN_OFF) / DAY) * DAY - VN_OFF; d <= t1; d += DAY)
    days.push({ s: Math.max(t0, d), e: Math.min(t1, d + DAY), d })
  // Bề rộng một ngày đủ (ngày đầu, ngày cuối thường chỉ một phần): đủ chỗ chữ thì ghi mọi ngày.
  const full = t1 > t0 ? ((xAt(t1) - xAt(t0)) / (t1 - t0)) * DAY : 0
  const skip = Math.max(1, Math.ceil(36 / Math.max(1, full)))
  const bandY = hourStep ? top + 22 : top + 2
  return (
    <g className="taxis">
      {days
        .slice(1)
        .filter((_, k) => skip === 1 || full >= 8 || (k + 1) % skip === 0)
        .map((x) => (
          <line key={`v${x.d}`} x1={xAt(x.d)} x2={xAt(x.d)} y1={plotTop} y2={top} className="dayline" />
        ))}
      {times.map((t) => (
        <text key={`t${t}`} x={xAt(t)} y={top + 16} textAnchor="middle">
          {hh(t)}
        </text>
      ))}
      {days.map((x, k) => {
        const a = xAt(x.s)
        const b = xAt(x.e)
        return (
          <g key={`d${x.d}`}>
            {k > 0 && skip === 1 && <line x1={a} x2={a} y1={bandY} y2={h - 2} className="daysep" />}
            {(skip > 1 ? k % skip === 0 && (k === 0 || x.e - x.s === DAY) : b - a >= 30) && (
              <text x={(a + b) / 2} y={h - 6} textAnchor="middle" className="dayl">
                {dd(x.d < t0 ? t0 : x.d)}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

/** Đường cong mềm qua các điểm (monotone, không vọt quá số thật). */
function curve(p: [number, number][]): string {
  const f = (v: number) => v.toFixed(1)
  if (p.length === 1) return `M${f(p[0][0])} ${f(p[0][1])}h0.1`
  const n = p.length
  const d: number[] = []
  const m: number[] = []
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0] || 1))
  m.push(d[0])
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2)
  m.push(d[n - 2])
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
      continue
    }
    const a = m[i] / d[i]
    const b = m[i + 1] / d[i]
    const t = a * a + b * b
    if (t > 9) {
      const k = 3 / Math.sqrt(t)
      m[i] = k * a * d[i]
      m[i + 1] = k * b * d[i]
    }
  }
  let s = `M${f(p[0][0])} ${f(p[0][1])}`
  for (let i = 0; i < n - 1; i++) {
    const dx = (p[i + 1][0] - p[i][0]) / 3
    s += `C${f(p[i][0] + dx)} ${f(p[i][1] + m[i] * dx)} ${f(p[i + 1][0] - dx)} ${f(p[i + 1][1] - m[i + 1] * dx)} ${f(p[i + 1][0])} ${f(p[i + 1][1])}`
  }
  return s
}

/** Màu khung theo kết quả của AI; khung bình thường không tô. */
const BAND_TONE: Record<ChartBand["tone"], string | null> = {
  high: "var(--red)",
  low: "var(--acc)",
  off: "var(--gap)",
  none: null,
}

/** Bề rộng chữ tên khung giờ, đo bằng phông đang dùng (cỡ chữ khớp .cband trong map.css). */
let meas: CanvasRenderingContext2D | null | undefined
function textW(s: string, px: number) {
  if (meas === undefined) meas = document.createElement("canvas").getContext("2d")
  if (!meas) return s.length * 5.8
  meas.font = `600 ${px}px ${getComputedStyle(document.body).fontFamily}`
  return meas.measureText(s).width
}

/** Một khung giờ trên thanh. Chật quá thì bỏ chữ (tên vẫn có ở bảng và khi rê chuột). Hai bên khung là chỗ trống
 * của thanh, nên chữ được lấn ra. */
function BandLabel({ b, x, y, w, on }: { b: ChartBand; x: number; y: number; w: number; on: boolean }) {
  const fits = textW(b.name, 11) <= w + 36
  return (
    <g className={`cband ${b.tone}${on ? " on" : ""}`}>
      <rect x={x + 1} y={y} width={Math.max(1, w - 2)} height={LANE_H} rx={Math.min(7, w / 3)} />
      {fits && (
        <text x={x + w / 2} y={y + LANE_H / 2 + 4} textAnchor="middle">
          {b.name}
        </text>
      )}
    </g>
  )
}

/** "26,40 - 48,45"; chỉ có một đầu thì ghi đầu đó. */
export const range = (lo: number | null | undefined, hi: number | null | undefined) =>
  lo != null && hi != null ? `${f2(lo)} - ${f2(hi)}` : f2(hi ?? lo)

/** Điểm AI báo bất thường nằm ngoài khoảng bình thường bao nhiêu; lower, upper AI đã làm tròn 2 chữ số. */
function offBand(p: SeriesPoint): { label: string; by: number } | null {
  if (!p.is_anomaly || p.value == null) return null
  const v = round2(p.value)
  if (p.lower != null && v < p.lower) return { label: CHART_LEGEND.below, by: p.lower - v }
  if (p.upper != null && v > p.upper) return { label: CHART_LEGEND.above, by: v - p.upper }
  return null
}

/** Tên đường số đo theo loại chuỗi. */
const valueName = (s: Series) =>
  s.quantity === "pressure" ? CHART_LEGEND.pressure : s.grain === "night" ? CHART_LEGEND.night : CHART_LEGEND.value

/** Một dòng khi rê chuột: tiêu đề và giá trị, màu chữ như chú giải. Có từ hai số thì đơn vị ghi chung ở dòng cuối. */
export function TipRow({ color, band, label, value }: { color: string; band?: boolean; label: string; value: string }) {
  return (
    <div className={band ? "tr band" : "tr"} style={{ "--c": color } as CSSProperties}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  )
}

export function SeriesChart({
  series,
  height = 220,
  grow,
  plain,
  eventCodes,
  extraLines = NO_LINES,
  peers,
  markTs,
  syncTs,
  view: viewProp,
  onView,
  onPick,
  ariaLabel,
  valueLabel,
  valueColor = "var(--ink)",
  area,
  onHoverTs,
  bands,
  activeBand,
  onHoverBand,
}: SeriesChartProps) {
  const T = T0 + (bands?.length ? LANE_H + 8 : 0)
  const gid = `ga${useId().replace(/[^\w-]/g, "")}`
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(360)
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null)
  const [ownView, setOwnView] = useState<ChartRange>(null)
  const view = onView ? (viewProp ?? null) : ownView
  const setView = onView ?? setOwnView
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ x: number; a: number; b: number; moved: boolean } | null>(null)
  // Các đường của vài nghìn điểm: giữ lại giữa các lần rê chuột, chỉ vẽ lại khi số, khoảng xem hay cỡ khung đổi.
  const kept = useRef<{ key: unknown[]; gaps: ReactNode; lines: ReactNode } | null>(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => setW(Math.max(240, Math.round(el.clientWidth)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const pts = series.points
  const n = pts.length
  const key0 = n ? `${n}${pts[0].ts}${pts[n - 1].ts}` : ""
  // Chuỗi đổi (khoảng khác, bước khác) thì về toàn bộ.
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ theo khoá chuỗi
  useEffect(() => setView(null), [key0])
  const va = view ? view[0] : 0
  const vb = view ? view[1] : Math.max(1, n - 1)
  const pw = w - L - R
  const zoom = useRef({ n, va, vb, pw, w })
  zoom.current = { n, va, vb, pw, w }

  // Lăn chuột: phóng to/thu nhỏ quanh con trỏ. Đã về toàn bộ mà còn lăn ra thì để trang cuộn.
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const { n, va, vb, pw, w } = zoom.current
      if (n < MIN_SPAN + 1) return
      const full = n - 1
      const span = vb - va
      if (e.deltaY > 0 && span >= full) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const f = Math.max(0, Math.min(1, (((e.clientX - r.left) / r.width) * w - L) / pw))
      const at = va + f * span
      const k = Math.exp(Math.max(-1, Math.min(1, e.deltaY / 300)))
      const ns = Math.max(MIN_SPAN, Math.min(full, span * k))
      if (ns >= full) return setView(null)
      let a = at - f * ns
      a = Math.max(0, Math.min(full - ns, a))
      setView([a, a + ns])
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  })
  const h = grow ? tall(height, w) : height
  const night = series.grain === "night"
  // Trục thời gian hai tầng (giờ hh:mm + dải ngày) khi điểm theo 15 phút/giờ; bước giờ chọn cho đủ chỗ chữ.
  const tAt = (f: number) => {
    const i = Math.max(0, Math.min(n - 1, Math.floor(f)))
    const a = new Date(pts[i].ts).getTime()
    const b = i < n - 1 ? new Date(pts[i + 1].ts).getTime() : a
    return a + (b - a) * (f - i)
  }
  const t0 = n ? tAt(va) : 0
  const t1 = n ? tAt(Math.min(vb, n - 1)) : 0
  const pxMs = t1 > t0 ? (w - L - R) / (t1 - t0) : 0
  const hourStep = !night && pxMs ? (HOUR_STEPS.find((k) => k * HOUR * pxMs >= 46) ?? null) : null
  const dated = !night && pxMs > 0
  const B = hourStep ? B2 : B1
  const i0 = Math.max(0, Math.floor(va))
  const i1 = Math.min(n - 1, Math.ceil(vb))
  const seen = (i: number) => i >= i0 && i <= i1
  // Ngưỡng cố định: theo từng điểm (mỗi khung giờ một mức) nếu có, không thì một mức cho cả chuỗi.
  const perDayFixed = pts.some((p) => p.fixed_upper != null || p.fixed_lower != null)
  /** Mọi số được vẽ từ điểm a đến điểm b. */
  const drawn = (a: number, b: number) => {
    const out: number[] = []
    const add = (v: number | null | undefined) => v != null && out.push(v)
    for (let i = a; i <= b; i++) {
      const p = pts[i]
      add(p.value)
      if (!plain) for (const v of [p.lower, p.upper]) add(v)
      for (const l of extraLines) add(l.values[i])
      if (perDayFixed) for (const v of [p.fixed_upper, p.fixed_lower]) add(v)
    }
    return out
  }
  // Trục tung theo phần đang xem (phóng to thì số co giãn theo). Phần đang xem trống mà khoảng đã chọn có số
  // thì vẫn vẽ, trục tung theo cả khoảng: chỗ trống là đoạn thiếu dữ liệu, không phải "Không có dữ liệu".
  let vals = drawn(i0, i1)
  if (!vals.length && view) vals = drawn(0, n - 1)
  if (!perDayFixed) for (const v of [series.fixed_upper, series.fixed_lower]) if (v != null) vals.push(v)

  if (!n || !vals.length)
    return (
      <div ref={box} className="cbox" style={{ height: h }}>
        <svg className="chart" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={ariaLabel}>
          <text x={w / 2} y={h / 2} textAnchor="middle">
            Không có dữ liệu
          </text>
        </svg>
      </div>
    )

  let lo = Math.min(...vals)
  let hi = Math.max(...vals)
  const pad = (hi - lo) * 0.1 || 1
  lo = lo >= 0 && lo - pad < 0 ? 0 : lo - pad
  hi += pad
  const low = Math.min(...vals)
  let tk = nice(lo, hi, Math.max(3, Math.round(h / 45)))
  lo = tk[0]
  // Chỉ âm rất nhẹ (sai số khi trừ các đồng hồ tổng): trục xuống vừa đủ thấy, không thêm cả một nấc dưới 0.
  if (low < 0 && -low < (tk[tk.length - 1] - low) * 0.05) {
    lo = low * 1.5
    tk = tk.filter((t) => t >= 0)
  }
  hi = tk[tk.length - 1]
  const x = (i: number) => L + pw * (n < 2 ? 0 : (i - va) / (vb - va))
  const y = (v: number) => T + (h - T - B) * (1 - (v - lo) / (hi - lo || 1))
  const tsMs = pts.map((p) => new Date(p.ts).getTime())
  const idxOf = (iso: string) => {
    const t = new Date(iso).getTime()
    let k = 0
    while (k < n - 1 && tsMs[k + 1] <= t) k++
    return k
  }

  const near = (i: number) => i >= i0 - 1 && i <= i1 + 1

  /** Các đoạn liền trong phần đang xem (bỏ qua chỗ trống), mỗi đoạn là dãy [x, y]. */
  const runs = (get: (i: number) => number | null) => {
    const out: [number, number][][] = []
    let cur: [number, number][] | null = null
    for (let i = Math.max(0, i0 - 1); i <= Math.min(n - 1, i1 + 1); i++) {
      const v = get(i)
      if (v == null) {
        cur = null
        continue
      }
      if (!cur) {
        cur = []
        out.push(cur)
      }
      cur.push([x(i), y(v)])
    }
    return out
  }
  const path = (get: (i: number) => number | null) => runs(get).map(curve).join("")
  /** Các nét ngang (ngưỡng đổi theo khung giờ): điểm cuối của mức này nối thẳng sang điểm đầu của mức kế. */
  const step = (get: (i: number) => number | null) =>
    runs(get)
      .map((r) =>
        r
          .map(([px, py], k) =>
            k && py === r[k - 1][1] ? `H${px.toFixed(1)}` : `${k ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`,
          )
          .join(""),
      )
      .join("")
  /** Vùng dưới đường số đo, khép xuống đáy trục. */
  const areaPath = (get: (i: number) => number | null) =>
    runs(get)
      .filter((r) => r.length > 1)
      .map((r) => `${curve(r)}L${r[r.length - 1][0].toFixed(1)} ${h - B}L${r[0][0].toFixed(1)} ${h - B}Z`)
      .join("")

  const shade = (a: number, b: number, color: string, op: number, key: string) => (
    <rect
      key={key}
      x={x(a) - 2}
      y={T}
      width={Math.max(4, x(b) - x(a) + 4)}
      height={h - T - B}
      fill={color}
      opacity={op}
    />
  )

  // Thiếu dữ liệu = khung đã qua mà không có số. Có số nhưng chưa có mức bình thường thì không phải thiếu.
  // Vẽ thành một hình, để các khung trống sát nhau không chồng màu lên nhau.
  const now = Date.now()
  const half = pw / (vb - va) / 2
  const gapPath = () =>
    spans(n, (i) => pts[i].value == null && tsMs[i] <= now && !(peers && extraLines.some((l) => l.values[i] != null)))
      .map(([a, b]) => {
        const gx = x(a) - half
        return `M${gx.toFixed(2)} ${T}H${Math.max(gx + 1, x(b) + half).toFixed(2)}V${h - B}H${gx.toFixed(2)}Z`
      })
      .join("")
  const evMap = leaksOf(series)
  const evs = [...evMap.values()]
    .filter((e) => !eventCodes || eventCodes.includes(e.event_code))
    .flatMap((e) => spans(n, (i) => pts[i].event_code === e.event_code).map((sp) => ({ sp, e })))
  const ops = series.op_log_spans.map((o) => [idxOf(o.from), idxOf(o.to)] as const)

  const bandArea = () => {
    const at = (i: number, v: number | null) => `${x(i).toFixed(1)} ${y(v as number).toFixed(1)}`
    const d = spans(n, (i) => pts[i].lower != null && pts[i].upper != null && near(i))
      .map(([a, b]) => {
        const ix = Array.from({ length: b - a + 1 }, (_, k) => a + k)
        const up = ix.map((i) => at(i, pts[i].upper))
        const dn = ix.map((i) => at(i, pts[i].lower)).reverse()
        return `M${[...up, ...dn].join("L")}Z`
      })
      .join("")
    return <path d={d} fill="var(--pipe)" opacity=".16" />
  }

  /** Vị trí x của một thời điểm (theo điểm gần nhất trước nó, nội suy tới điểm sau). */
  const xAt = (t: number) => {
    let lo = 0
    let hi = n - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (tsMs[mid] <= t) lo = mid
      else hi = mid - 1
    }
    const a = tsMs[lo]
    const b = lo < n - 1 ? tsMs[lo + 1] : a
    return x(lo) + (b > a ? ((t - a) / (b - a)) * (x(lo + 1) - x(lo)) : 0)
  }
  const lab = (i: number) => (night ? fDate(pts[i].ts) : fDateTime(pts[i].ts))
  const every = Math.max(1, Math.ceil((i1 - i0 + 1) / Math.max(3, Math.floor((w - L) / 80))))
  const mark = markTs ? idxOf(markTs) : null
  const sync = syncTs && !hover ? tsMs.indexOf(Date.parse(syncTs)) : -1

  const bandAt = (t: number) => bands?.find((b) => b.from <= t && t < b.to)
  // Khung giờ trong phần đang xem. Điểm cuối là đầu khung 15 phút, nên khung kéo tới hết trục.
  const strips = (bands ?? [])
    .map((b) => ({ b, a: Math.max(L, xAt(b.from)), z: Math.min(w - R, xAt(b.to)) }))
    .filter((s) => s.z - s.a > 1)

  const key = [series, extraLines, w, h, T, va, vb, lo, hi, plain, area, valueColor, markTs]
  if (!kept.current || key.some((v, i) => v !== kept.current?.key[i]))
    kept.current = {
      key,
      gaps: <path d={gapPath()} fill="var(--gap)" opacity=".22" />,
      lines: (
        <>
          {!plain && bandArea()}
          {mark != null && (
            <line x1={x(mark)} x2={x(mark)} y1={T} y2={h - B} stroke="var(--acc)" strokeWidth="1.6" opacity=".75" />
          )}
          {!plain && <path d={path((i) => pts[i].normal)} fill="none" stroke="var(--pipe)" strokeWidth="1.4" />}
          {!plain && pts.some((p) => p.ref_normal != null) && (
            <path
              d={path((i) => pts[i].ref_normal)}
              fill="none"
              stroke="var(--violet)"
              strokeWidth="1.4"
              strokeDasharray="5 4"
            />
          )}
          {perDayFixed
            ? (["fixed_upper", "fixed_lower"] as const).map((k) => (
                <path
                  key={k}
                  d={step((i) => pts[i][k] ?? null)}
                  fill="none"
                  stroke="var(--red)"
                  strokeWidth="1.2"
                  strokeDasharray="5 4"
                />
              ))
            : ([series.fixed_upper, series.fixed_lower] as const).map((v, k) =>
                v != null ? (
                  // biome-ignore lint/suspicious/noArrayIndexKey: hai đường cố định
                  <line key={k} x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="var(--red)" strokeDasharray="5 4" />
                ) : null,
              )}
          {area && (
            <>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={valueColor} stopOpacity=".26" />
                  <stop offset="1" stopColor={valueColor} stopOpacity=".02" />
                </linearGradient>
              </defs>
              <path d={areaPath((i) => pts[i].value)} fill={`url(#${gid})`} stroke="none" />
            </>
          )}
          {extraLines.map((l) => (
            <path
              key={l.id ?? l.name}
              d={path((i) => l.values[i] ?? null)}
              fill="none"
              stroke={l.color}
              strokeWidth={peers ? 2 : 1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={l.dash ? "5 4" : undefined}
            />
          ))}
          <path
            d={path((i) => pts[i].value)}
            fill="none"
            stroke={valueColor}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {pts.map((p, i) =>
            p.is_anomaly && p.value != null && near(i) ? (
              <circle
                key={p.ts}
                cx={x(i).toFixed(1)}
                cy={y(p.value).toFixed(1)}
                r={i1 - i0 > 200 ? 2.2 : 3.4}
                fill="var(--red)"
              />
            ) : null,
          )}
        </>
      ),
    }
  const plot = kept.current

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const vx = ((e.clientX - r.left) / r.width) * w
    const d = drag.current
    if (d && e.buttons) {
      // Đang phóng to: kéo để dời khung xem.
      const dx = ((vx - d.x) / pw) * (d.b - d.a)
      if (Math.abs(vx - d.x) > 3) d.moved = true
      if (d.moved) {
        const a = Math.max(0, Math.min(n - 1 - (d.b - d.a), d.a - dx))
        setView([a, a + (d.b - d.a)])
        setHover(null)
        return
      }
    }
    const i = Math.max(i0, Math.min(i1, Math.round(va + ((vx - L) / pw) * (vb - va))))
    setHover({ i, x: e.clientX, y: e.clientY })
    onHoverTs?.(pts[i].ts)
    onHoverBand?.(bandAt(tsMs[i])?.key ?? null)
  }

  const hp = hover ? pts[hover.i] : null
  const peersAt = (i: number): { id?: string; name: string; color: string; value: number | null }[] =>
    extraLines.map((l) => ({ id: l.id, name: l.name, color: l.color, value: l.values[i] ?? null }))
  const off = hp && offBand(hp)
  // Chỉ có một số thì đơn vị nằm cạnh số.
  const shared = sharedUnit(series.unit, plain ? 1 + extraLines.length : 2)
  const say = (v: number | null | undefined) => (shared ? f2(v) : withUnit(f2(v), series.unit))
  const tipStyle: CSSProperties | undefined = hover
    ? {
        display: "block",
        top: Math.max(
          8,
          Math.min(hover.y + 14, window.innerHeight - (peers ? 90 + (extraLines.length + 1) * 20 : TIP_H)),
        ),
        // Sát mép phải thì mở sang trái con trỏ.
        ...(hover.x + 14 + TIP_W > window.innerWidth
          ? { right: window.innerWidth - hover.x + 14 }
          : { left: hover.x + 14 }),
      }
    : undefined

  return (
    <div ref={box} className="cbox" style={{ height: h }}>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: chọn điểm bằng chuột là phụ; số liệu có ở khối khác */}
      <svg
        className="chart"
        viewBox={`0 0 ${w} ${h}`}
        width={w}
        height={h}
        role="img"
        aria-label={ariaLabel ?? "Biểu đồ"}
        ref={svgRef}
        onPointerMove={onMove}
        onPointerDown={(e) => {
          if (!view) return
          const r = e.currentTarget.getBoundingClientRect()
          drag.current = { x: ((e.clientX - r.left) / r.width) * w, a: va, b: vb, moved: false }
        }}
        onPointerUp={() => {
          if (drag.current?.moved) setTimeout(() => (drag.current = null))
          else drag.current = null
        }}
        onPointerLeave={() => {
          drag.current = null
          setHover(null)
          onHoverTs?.(null)
          onHoverBand?.(null)
        }}
        onDoubleClick={() => setView(null)}
        onClick={onPick && hover && !drag.current?.moved ? () => onPick(hover.i) : undefined}
        style={view ? { cursor: "grab" } : onPick ? { cursor: "pointer" } : undefined}
      >
        <defs>
          <clipPath id={`${gid}c`}>
            <rect x={L} y={0} width={pw} height={h} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${gid}c)`}>
          {strips.map(({ b, a, z }) =>
            BAND_TONE[b.tone] || b.key === activeBand ? (
              <rect
                key={`bn${b.key}`}
                x={a}
                y={T}
                width={z - a}
                height={h - T - B}
                fill={BAND_TONE[b.tone] ?? "var(--pipe)"}
                opacity={b.key === activeBand ? 0.12 : 0.06}
              />
            ) : null,
          )}
          {plot.gaps}
          {evs.map(({ sp: [a, b], e }) => shade(a, b, LEAK_COLOR, 0.11, `e${e.event_code}${a}`))}
          {ops.map(([a, b], k) => shade(a, b, "var(--ochre)", 0.14, `o${k}`))}
        </g>
        {!!bands?.length && <rect className="clane" x={L} y={4} width={pw} height={LANE_H} rx={7} />}
        {strips.map(({ b, a, z }) => (
          <BandLabel key={b.key} b={b} x={a} y={4} w={z - a} on={b.key === activeBand} />
        ))}
        {tk.map((v) => (
          <g key={v}>
            <line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={L - 6} y={y(v) + 3.5} textAnchor="end">
              {tk[1] - tk[0] < 0.1 ? f2(v) : tk[1] - tk[0] < 1 ? f1(v) : Math.round(v)}
            </text>
          </g>
        ))}
        <text x={L + 6} y={y(tk[tk.length - 1]) + 3.5} className="cunit">
          {series.unit}
        </text>
        <g clipPath={`url(#${gid}c)`}>{plot.lines}</g>
        {dated ? (
          <TimeAxis t0={t0} t1={t1} hourStep={hourStep} xAt={xAt} top={h - B} h={h} plotTop={T} />
        ) : (
          pts.map((p, i) =>
            i % every === 0 && seen(i) ? (
              <text key={`l${p.ts}`} x={x(i)} y={h - 6} textAnchor="middle">
                {lab(i)}
              </text>
            ) : null,
          )
        )}
        {sync >= 0 && sync >= va && sync <= vb && (
          <g>
            <line x1={x(sync)} x2={x(sync)} y1={T} y2={h - B} stroke="var(--line2)" />
            {pts[sync].value != null && (
              <circle
                cx={x(sync)}
                cy={y(pts[sync].value as number)}
                r="4"
                fill={pts[sync].is_anomaly ? "var(--red)" : valueColor}
                stroke="var(--panel)"
                strokeWidth="2"
              />
            )}
          </g>
        )}
        {hover && (
          <g>
            <line x1={x(hover.i)} x2={x(hover.i)} y1={T} y2={h - B} stroke="var(--line2)" />
            {peers &&
              peersAt(hover.i).map((l) =>
                l.value == null ? null : (
                  <circle
                    key={l.id ?? l.name}
                    cx={x(hover.i)}
                    cy={y(l.value)}
                    r="4.5"
                    fill={l.color}
                    stroke="var(--panel)"
                    strokeWidth="2"
                  />
                ),
              )}
            {hp?.value != null && (
              <circle
                cx={x(hover.i)}
                cy={y(hp.value)}
                r="4.5"
                fill={hp.is_anomaly ? "var(--red)" : valueColor}
                stroke="var(--panel)"
                strokeWidth="2"
              />
            )}
          </g>
        )}
      </svg>
      {hover && hp && (
        <div id="ctip" style={tipStyle}>
          <h5>{night ? `Đêm ${fDate(hp.ts)}` : fDateTimeY(hp.ts)}</h5>
          {bandAt(tsMs[hover.i]) && <div className="bd">{bandAt(tsMs[hover.i])?.name}</div>}
          {peers ? (
            [
              { id: "0", name: valueLabel ?? valueName(series), color: valueColor, value: hp.value },
              ...peersAt(hover.i),
            ]
              // Cao xuống thấp như thứ tự các đường trên hình; đồng hồ thiếu số ở cuối.
              .sort((a, b) => (b.value ?? -1e9) - (a.value ?? -1e9))
              .map((l) => (
                <div key={l.id ?? l.name}>
                  <i style={{ background: l.color }} />
                  <span>{l.name}</span>
                  <b>{say(l.value)}</b>
                </div>
              ))
          ) : (
            <>
              {/* Điểm bất thường: dòng số thực tế chuyển đỏ. */}
              <TipRow
                color={hp.is_anomaly ? "var(--red)" : valueColor}
                label={valueLabel ?? valueName(series)}
                value={say(hp.value)}
              />
              {extraLines.map((l) => (
                <TipRow key={l.id ?? l.name} color={l.color} label={l.name} value={f2(l.values[hover.i])} />
              ))}
            </>
          )}
          {!plain && (
            <>
              <TipRow color="var(--pipe)" label={CHART_LEGEND.normal} value={f2(hp.normal)} />
              <TipRow color="var(--pipe)" band label={CHART_LEGEND.band} value={range(hp.lower, hp.upper)} />
              {off && <TipRow color="var(--red)" label={off.label} value={`${f2(off.by)} ${series.unit}`} />}
              {(perDayFixed || series.fixed_upper != null || series.fixed_lower != null) && (
                <TipRow
                  color="var(--red)"
                  label={CHART_LEGEND.fixed}
                  value={
                    perDayFixed ? range(hp.fixed_lower, hp.fixed_upper) : range(series.fixed_lower, series.fixed_upper)
                  }
                />
              )}
            </>
          )}
          {shared && <div className="un">Đơn vị: {series.unit}</div>}
        </div>
      )}
    </div>
  )
}

/** Chú giải đi kèm: chỉ hiện mục có trong chuỗi. */
export function SeriesLegend({
  series,
  plain,
  valueLabel,
  valueColor = "var(--ink)",
  extraLines = [],
  omitLone,
}: {
  series: Series
  plain?: boolean
  valueLabel?: string
  valueColor?: string
  extraLines?: ExtraLine[]
  /** Chỉ có một mục thì không hiện (một chuỗi: tên thẻ đã nói vẽ gì). */
  omitLone?: boolean
}) {
  const p = series.points
  const items = [
    { color: valueColor, label: valueLabel ?? valueName(series) },
    ...extraLines.map((l) => ({ color: l.color, label: l.name, kind: l.dash ? ("dash" as const) : undefined })),
    ...(plain
      ? []
      : [
          ...(p.some((x) => x.normal != null) ? [{ color: "var(--pipe)", label: CHART_LEGEND.normal }] : []),
          ...(p.some((x) => x.lower != null && x.upper != null)
            ? [{ color: "var(--pipe)", label: CHART_LEGEND.band, kind: "band" as const }]
            : []),
        ]),
    ...(series.fixed_upper != null || series.fixed_lower != null || p.some((x) => x.fixed_upper != null)
      ? [{ color: "var(--red)", label: CHART_LEGEND.fixed, kind: "dash" as const }]
      : []),
    ...(p.some((x) => x.is_anomaly)
      ? [{ color: "var(--red)", label: CHART_LEGEND.anomaly, kind: "dot" as const }]
      : []),
    ...(leaksOf(series).size ? [{ color: LEAK_COLOR, label: CHART_LEGEND.event, kind: "band" as const }] : []),
    ...(series.op_log_spans.length ? [{ color: "var(--ochre)", label: CHART_LEGEND.op, kind: "band" as const }] : []),
    ...(p.some((x) => x.value == null && Date.parse(x.ts) <= Date.now())
      ? [{ color: "var(--gap)", label: CHART_LEGEND.gap, kind: "band" as const }]
      : []),
  ]
  if (omitLone && items.length < 2) return null
  return <Legend items={items} />
}
