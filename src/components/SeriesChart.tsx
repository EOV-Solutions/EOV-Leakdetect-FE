/**
 * Biểu đồ chuỗi phân tích (vẽ SVG như chart() của demo).
 * Hiện: số đo, mức bình thường, dải bình thường (lower–upper), ngưỡng cố định (nếu có), chấm đỏ bất thường,
 * đoạn xám thiếu dữ liệu, đoạn cam nghi rò rỉ (event_code), đoạn vàng nhật ký vận hành.
 *
 *   const q = useSeries({ meter_code: "70101", grain: "night", from, to })
 *   <QueryState q={q}>{(s) => <><SeriesChart series={s} /><SeriesLegend series={s} /></>}</QueryState>
 */

import { type CSSProperties, type PointerEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import type { Series, SeriesEvent } from "@/api/types"
import { f1, fDate, fDateTime, fDateTimeY, fDateY } from "@/core/format"
import { CHART_LEGEND } from "@/core/labels"
import { Legend } from "./ui"

export interface ExtraLine {
  name: string
  values: (number | null)[]
  color: string
  dash?: boolean
}

/** Dải khung giờ phía trên vùng vẽ. */
export interface ChartBand {
  key: string
  from: number
  to: number
  name: string
  tone: "high" | "low" | "off" | "none"
}

export interface SeriesChartProps {
  series: Series
  height?: number
  /** Ẩn mức bình thường và dải (ví dụ biểu đồ áp lực). */
  plain?: boolean
  /** Chỉ tô đoạn nghi rò rỉ của các mã này; không truyền thì tô mọi đoạn nghi rò rỉ. */
  eventCodes?: string[]
  /** Đường thêm cùng trục, cùng số điểm với series.points. */
  extraLines?: ExtraLine[]
  /** Vạch dọc tại thời điểm này (ví dụ bắt đầu nghi rò rỉ). */
  markTs?: string | null
  /** Bấm vào một điểm. */
  onPick?: (index: number) => void
  ariaLabel?: string
  /** Tên đường số đo (mặc định "Số đo"). */
  valueLabel?: string
  /** Màu đường số đo (mặc định màu chữ). */
  valueColor?: string
  /** Tô lớp màu nhạt chuyển dần dưới đường số đo. */
  area?: boolean
  /** Mỗi điểm là một ngày: nhãn chỉ ghi ngày. */
  daily?: boolean
  /** Khung giờ: dải tên phía trên, nền nhạt cho khung cao, thấp. */
  bands?: ChartBand[]
  /** Khung đang trỏ ở nơi khác (bảng), tô đậm hơn. */
  activeBand?: string | null
  onHoverBand?: (key: string | null) => void
  /** Rê chuột: báo thời điểm của điểm đang trỏ (null khi rời), để biểu đồ khác vẽ vạch cùng chỗ. */
  onHoverTs?: (ts: string | null) => void
}

const L = 44
const R = 18
const T0 = 14
/** Chiều cao dải khung giờ. */
const BAND_H = 34
/** Đáy: một tầng nhãn; hai tầng (giờ, dải ngày). */
const B1 = 22
const B2 = 40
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

function nice(lo: number, hi: number, n: number) {
  const r = hi - lo || 1
  const s0 = r / n
  const p = 10 ** Math.floor(Math.log10(s0))
  const f = s0 / p
  const st = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p
  const out: number[] = []
  // Mốc cuối luôn >= hi để không cắt đỉnh.
  for (let v = Math.floor(lo / st) * st; ; v += st) {
    out.push(Math.round(v / st) * st)
    if (v >= hi - st * 0.001) break
  }
  return out
}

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
function TimeAxis({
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
  const bandY = hourStep ? top + 20 : top + 2
  return (
    <g className="taxis">
      {days.slice(1).map((x) => (
        <line key={`v${x.d}`} x1={xAt(x.d)} x2={xAt(x.d)} y1={plotTop} y2={top} className="dayline" />
      ))}
      {times.map((t) => (
        <text key={`t${t}`} x={xAt(t)} y={top + 13} textAnchor="middle">
          {hh(t)}
        </text>
      ))}
      {days.map((x, k) => {
        const a = xAt(x.s)
        const b = xAt(x.e)
        return (
          <g key={`d${x.d}`}>
            {k > 0 && skip === 1 && <line x1={a} x2={a} y1={bandY} y2={h - 2} className="daysep" />}
            {(skip > 1 ? k % skip === 0 : b - a >= 30) && (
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

/** Ô tên khung giờ: một dòng, chật thì hai dòng, chật nữa thì bỏ chữ (tên vẫn có ở bảng và khi rê chuột). */
function BandLabel({ b, x, w, on }: { b: ChartBand; x: number; w: number; on: boolean }) {
  const fits = (s: string) => s.length * 5.6 <= w - 3
  let lines: string[] = []
  if (fits(b.name)) lines = [b.name]
  else {
    const words = b.name.split(" ")
    for (let k = words.length - 1; k > 0 && !lines.length; k--) {
      const two = [words.slice(0, k).join(" "), words.slice(k).join(" ")]
      if (two.every(fits)) lines = two
    }
  }
  return (
    <g className={`cband ${b.tone}${on ? " on" : ""}`}>
      <rect x={x + 1} y={4} width={Math.max(1, w - 2)} height={BAND_H} rx={Math.min(7, w / 3)} />
      {lines.map((s, i) => (
        <text
          key={s}
          x={x + w / 2}
          y={4 + BAND_H / 2 + 4 + (lines.length === 2 ? (i ? 6.5 : -6.5) : 0)}
          textAnchor="middle"
        >
          {s}
        </text>
      ))}
    </g>
  )
}

/** "26,4 - 48,4"; chỉ có một đầu thì ghi đầu đó. */
const range = (lo: number | null | undefined, hi: number | null | undefined) =>
  lo != null && hi != null ? `${f1(lo)} - ${f1(hi)}` : f1(hi ?? lo)

/** Một dòng khi rê chuột: tiêu đề và giá trị, màu chữ như chú giải. Đơn vị ghi chung ở dòng cuối. */
function TipRow({ color, band, label, value }: { color: string; band?: boolean; label: string; value: string }) {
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
  plain,
  eventCodes,
  extraLines = [],
  markTs,
  onPick,
  ariaLabel,
  valueLabel,
  valueColor = "var(--ink)",
  area,
  daily,
  onHoverTs,
  bands,
  activeBand,
  onHoverBand,
}: SeriesChartProps) {
  const T = T0 + (bands?.length ? BAND_H + 6 : 0)
  const gid = `ga${useId().replace(/[^\w-]/g, "")}`
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(360)
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null)
  /** Khoảng đang xem theo chỉ số điểm [a, b]; null = cả chuỗi. */
  const [view, setView] = useState<[number, number] | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ x: number; a: number; b: number; moved: boolean } | null>(null)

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
  const h = height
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
  const hourStep = !night && !daily && pxMs ? (HOUR_STEPS.find((k) => k * HOUR * pxMs >= 46) ?? null) : null
  const dated = !night && !daily && pxMs > 0
  const B = hourStep ? B2 : B1
  // Trục tung theo phần đang xem (phóng to thì số co giãn theo).
  const i0 = Math.max(0, Math.floor(va))
  const i1 = Math.min(n - 1, Math.ceil(vb))
  const seen = (i: number) => i >= i0 && i <= i1
  const vals: number[] = []
  pts.forEach((p, i) => {
    if (!seen(i)) return
    if (p.value != null) vals.push(p.value)
    if (!plain && p.lower != null) vals.push(p.lower)
    if (!plain && p.upper != null) vals.push(p.upper)
  })
  for (const l of extraLines)
    l.values.forEach((v, i) => {
      if (v != null && seen(i)) vals.push(v)
    })
  // Ngưỡng cố định: theo từng điểm (mỗi ngày một mức) nếu có, không thì một mức cho cả chuỗi.
  const perDayFixed = pts.some((p) => p.fixed_upper != null || p.fixed_lower != null)
  if (perDayFixed) {
    pts.forEach((p, i) => {
      if (!seen(i)) return
      if (p.fixed_upper != null) vals.push(p.fixed_upper)
      if (p.fixed_lower != null) vals.push(p.fixed_lower)
    })
  } else {
    if (series.fixed_upper != null) vals.push(series.fixed_upper)
    if (series.fixed_lower != null) vals.push(series.fixed_lower)
  }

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
  const tk = nice(lo, hi, Math.max(3, Math.round(h / 45)))
  lo = tk[0]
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

  /** Các đoạn liền (bỏ qua chỗ trống), mỗi đoạn là dãy [x, y]. */
  const runs = (get: (i: number) => number | null) => {
    const out: [number, number][][] = []
    let cur: [number, number][] | null = null
    for (let i = 0; i < n; i++) {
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
  /** Đường bậc thang (ngưỡng đổi theo ngày, không làm mềm). */
  const step = (get: (i: number) => number | null) =>
    runs(get)
      .map((r) => r.map(([px, py], k) => `${k ? `H${px.toFixed(1)}V` : `M${px.toFixed(1)} `}${py.toFixed(1)}`).join(""))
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

  const gaps = spans(n, (i) => !pts[i].enough_data)
  const evMap = leaksOf(series)
  const evs = [...evMap.values()]
    .filter((e) => !eventCodes || eventCodes.includes(e.event_code))
    .flatMap((e) => spans(n, (i) => pts[i].event_code === e.event_code).map((sp) => ({ sp, e })))
  const ops = series.op_log_spans.map((o) => [idxOf(o.from), idxOf(o.to)] as const)

  const band =
    !plain &&
    (() => {
      const up: string[] = []
      const dn: string[] = []
      for (let i = 0; i < n; i++) {
        const p = pts[i]
        if (p.lower == null || p.upper == null) continue
        up.push(`${x(i).toFixed(1)},${y(p.upper).toFixed(1)}`)
        dn.unshift(`${x(i).toFixed(1)},${y(p.lower).toFixed(1)}`)
      }
      return up.length ? <polygon points={[...up, ...dn].join(" ")} fill="var(--pipe)" opacity=".16" /> : null
    })()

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
  const lab = (i: number) => (night || daily ? fDate(pts[i].ts) : fDateTime(pts[i].ts))
  const every = Math.max(1, Math.ceil((i1 - i0 + 1) / Math.max(3, Math.floor((w - L) / 80))))
  const mark = markTs ? idxOf(markTs) : null

  const bandAt = (t: number) => bands?.find((b) => b.from <= t && t < b.to)
  // Khung giờ trong phần đang xem. Điểm cuối là đầu khung 15 phút, nên khung kéo tới hết trục.
  const strips = (bands ?? [])
    .map((b) => ({ b, a: Math.max(L, xAt(b.from)), z: Math.min(w - R, xAt(b.to)) }))
    .filter((s) => s.z - s.a > 1)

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
  const tipStyle: CSSProperties | undefined = hover
    ? {
        display: "block",
        left: Math.min(hover.x + 14, window.innerWidth - 270),
        top: Math.min(hover.y + 14, window.innerHeight - 140),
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
          {gaps.map(([a, b]) => shade(a, b, "var(--gap)", 0.18, `g${a}`))}
          {evs.map(({ sp: [a, b], e }) => shade(a, b, LEAK_COLOR, 0.11, `e${e.event_code}${a}`))}
          {ops.map(([a, b], k) => shade(a, b, "var(--ochre)", 0.14, `o${k}`))}
        </g>
        {strips.map(({ b, a, z }) => (
          <BandLabel key={b.key} b={b} x={a} w={z - a} on={b.key === activeBand} />
        ))}
        {tk.map((v) => (
          <g key={v}>
            <line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={L - 6} y={y(v) + 3.5} textAnchor="end">
              {tk[1] - tk[0] < 1 ? f1(v) : Math.round(v)}
            </text>
          </g>
        ))}
        <text x={L + 6} y={y(tk[tk.length - 1]) + 3.5} className="cunit">
          {series.unit}
        </text>
        <g clipPath={`url(#${gid}c)`}>
          {band}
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
              key={l.name}
              d={path((i) => l.values[i] ?? null)}
              fill="none"
              stroke={l.color}
              strokeWidth="1.8"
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
            p.is_anomaly && p.value != null ? (
              <circle
                key={p.ts}
                cx={x(i).toFixed(1)}
                cy={y(p.value).toFixed(1)}
                r={i1 - i0 > 200 ? 2.2 : 3.4}
                fill="var(--red)"
              />
            ) : null,
          )}
        </g>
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
        {hover && (
          <g>
            <line x1={x(hover.i)} x2={x(hover.i)} y1={T} y2={h - B} stroke="var(--line2)" />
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
          <h5>{night ? `Đêm ${fDate(hp.ts)}` : daily ? fDateY(hp.ts) : fDateTimeY(hp.ts)}</h5>
          {bandAt(tsMs[hover.i]) && <div className="bd">{bandAt(tsMs[hover.i])?.name}</div>}
          {/* Điểm bất thường: dòng lưu lượng thực tế chuyển đỏ. */}
          <TipRow
            color={hp.is_anomaly ? "var(--red)" : valueColor}
            label={valueLabel ?? (night ? CHART_LEGEND.night : CHART_LEGEND.value)}
            value={hp.value == null ? "--" : f1(hp.value)}
          />
          {extraLines.map((l) => (
            <TipRow key={l.name} color={l.color} label={l.name} value={f1(l.values[hover.i])} />
          ))}
          {!plain && (
            <>
              <TipRow color="var(--pipe)" label={CHART_LEGEND.normal} value={f1(hp.normal)} />
              <TipRow color="var(--pipe)" band label={CHART_LEGEND.band} value={range(hp.lower, hp.upper)} />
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
          <div className="un">Đơn vị: {series.unit}</div>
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
  const night = series.grain === "night"
  const items = [
    { color: valueColor, label: valueLabel ?? (night ? CHART_LEGEND.night : CHART_LEGEND.value) },
    ...extraLines.map((l) => ({ color: l.color, label: l.name, kind: l.dash ? ("dash" as const) : undefined })),
    ...(plain
      ? []
      : [
          { color: "var(--pipe)", label: CHART_LEGEND.normal },
          { color: "var(--pipe)", label: CHART_LEGEND.band, kind: "band" as const },
        ]),
    ...(series.fixed_upper != null || series.fixed_lower != null || p.some((x) => x.fixed_upper != null)
      ? [{ color: "var(--red)", label: CHART_LEGEND.fixed, kind: "dash" as const }]
      : []),
    ...(p.some((x) => x.is_anomaly)
      ? [{ color: "var(--red)", label: CHART_LEGEND.anomaly, kind: "dot" as const }]
      : []),
    ...(leaksOf(series).size ? [{ color: LEAK_COLOR, label: CHART_LEGEND.event, kind: "band" as const }] : []),
    ...(series.op_log_spans.length ? [{ color: "var(--ochre)", label: CHART_LEGEND.op, kind: "band" as const }] : []),
    ...(p.some((x) => !x.enough_data) ? [{ color: "var(--gap)", label: CHART_LEGEND.gap, kind: "band" as const }] : []),
  ]
  if (omitLone && items.length < 2) return null
  return <Legend items={items} />
}
