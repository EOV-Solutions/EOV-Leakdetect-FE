/**
 * Biểu đồ chuỗi phân tích (vẽ SVG như chart() của demo).
 * Hiện: số đo, mức bình thường, dải bình thường (lower–upper), ngưỡng cố định (nếu có), chấm đỏ bất thường,
 * đoạn xám thiếu dữ liệu, đoạn cam nghi rò (event_code), đoạn vàng nhật ký vận hành.
 *
 *   const q = useSeries({ meter_code: "70101", grain: "night", from, to })
 *   <QueryState q={q}>{(s) => <><SeriesChart series={s} /><SeriesLegend series={s} /></>}</QueryState>
 */

import { type CSSProperties, type PointerEvent, useLayoutEffect, useRef, useState } from "react"
import type { Series } from "@/api/types"
import { f1, fDate, fDateTime } from "@/core/format"
import { CHART_LEGEND } from "@/core/labels"
import { Legend } from "./ui"

export interface ExtraLine {
  name: string
  values: (number | null)[]
  color: string
  dash?: boolean
}

export interface SeriesChartProps {
  series: Series
  height?: number
  /** Ẩn mức bình thường và dải (ví dụ biểu đồ áp lực). */
  plain?: boolean
  /** Chỉ tô đoạn nghi rò của các mã này; không truyền thì tô mọi đoạn có event_code. */
  eventCodes?: string[]
  /** Đường thêm cùng trục, cùng số điểm với series.points. */
  extraLines?: ExtraLine[]
  /** Vạch dọc tại thời điểm này (ví dụ bắt đầu nghi rò). */
  markTs?: string | null
  /** Bấm vào một điểm. */
  onPick?: (index: number) => void
  ariaLabel?: string
}

const L = 44
const R = 18
const T = 18
const B = 22

function nice(lo: number, hi: number, n: number) {
  const r = hi - lo || 1
  const s0 = r / n
  const p = 10 ** Math.floor(Math.log10(s0))
  const f = s0 / p
  const st = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p
  const out: number[] = []
  for (let v = Math.floor(lo / st) * st; v <= hi + st * 0.01; v += st) out.push(Math.round(v / st) * st)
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

export function SeriesChart({
  series,
  height = 220,
  plain,
  eventCodes,
  extraLines = [],
  markTs,
  onPick,
  ariaLabel,
}: SeriesChartProps) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(360)
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null)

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
  const h = height
  const night = series.grain === "night"
  const vals: number[] = []
  for (const p of pts) {
    if (p.value != null) vals.push(p.value)
    if (!plain && p.lower != null) vals.push(p.lower)
    if (!plain && p.upper != null) vals.push(p.upper)
  }
  for (const l of extraLines) for (const v of l.values) if (v != null) vals.push(v)
  if (series.fixed_upper != null) vals.push(series.fixed_upper)
  if (series.fixed_lower != null) vals.push(series.fixed_lower)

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
  const x = (i: number) => L + (w - L - R) * (n < 2 ? 0 : i / (n - 1))
  const y = (v: number) => T + (h - T - B) * (1 - (v - lo) / (hi - lo || 1))
  const tsMs = pts.map((p) => new Date(p.ts).getTime())
  const idxOf = (iso: string) => {
    const t = new Date(iso).getTime()
    let k = 0
    while (k < n - 1 && tsMs[k + 1] <= t) k++
    return k
  }

  const path = (get: (i: number) => number | null) => {
    let d = ""
    let pen = false
    for (let i = 0; i < n; i++) {
      const v = get(i)
      if (v == null) {
        pen = false
        continue
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`
      pen = true
    }
    return d
  }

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
  const evs = spans(n, (i) => {
    const c = pts[i].event_code
    return c != null && (!eventCodes || eventCodes.includes(c))
  })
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

  const lab = (i: number) => (night ? fDate(pts[i].ts) : fDateTime(pts[i].ts))
  const every = Math.max(1, Math.ceil(n / Math.max(3, Math.floor((w - L) / 80))))
  const mark = markTs ? idxOf(markTs) : null

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const vx = ((e.clientX - r.left) / r.width) * w
    const i = Math.max(0, Math.min(n - 1, Math.round(((vx - L) / (w - L - R)) * (n - 1))))
    setHover({ i, x: e.clientX, y: e.clientY })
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
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        onClick={onPick && hover ? () => onPick(hover.i) : undefined}
        style={onPick ? { cursor: "pointer" } : undefined}
      >
        {gaps.map(([a, b]) => shade(a, b, "var(--gap)", 0.18, `g${a}`))}
        {evs.map(([a, b]) => shade(a, b, "var(--leak)", 0.11, `e${a}`))}
        {ops.map(([a, b], k) => shade(a, b, "var(--ochre)", 0.14, `o${k}`))}
        {tk.map((v) => (
          <g key={v}>
            <line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={L - 6} y={y(v) + 3.5} textAnchor="end">
              {tk[1] - tk[0] < 1 ? f1(v) : Math.round(v)}
            </text>
          </g>
        ))}
        <text x="4" y="10" style={{ fontWeight: 600 }}>
          {series.unit}
        </text>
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
        {series.fixed_upper != null && (
          <line
            x1={L}
            x2={w - R}
            y1={y(series.fixed_upper)}
            y2={y(series.fixed_upper)}
            stroke="var(--red)"
            strokeDasharray="5 4"
          />
        )}
        {series.fixed_lower != null && (
          <line
            x1={L}
            x2={w - R}
            y1={y(series.fixed_lower)}
            y2={y(series.fixed_lower)}
            stroke="var(--red)"
            strokeDasharray="5 4"
          />
        )}
        {extraLines.map((l) => (
          <path
            key={l.name}
            d={path((i) => l.values[i] ?? null)}
            fill="none"
            stroke={l.color}
            strokeWidth="1.6"
            strokeDasharray={l.dash ? "5 4" : undefined}
          />
        ))}
        <path d={path((i) => pts[i].value)} fill="none" stroke="var(--ink)" strokeWidth="1.7" strokeLinejoin="round" />
        {pts.map((p, i) =>
          p.is_anomaly && p.value != null ? (
            <circle
              key={p.ts}
              cx={x(i).toFixed(1)}
              cy={y(p.value).toFixed(1)}
              r={n > 200 ? 2.2 : 3.4}
              fill="var(--red)"
            />
          ) : null,
        )}
        {pts.map((p, i) =>
          i % every === 0 ? (
            <text key={`l${p.ts}`} x={x(i)} y={h - 6} textAnchor="middle">
              {lab(i)}
            </text>
          ) : null,
        )}
        {hover && (
          <g>
            <line x1={x(hover.i)} x2={x(hover.i)} y1={T} y2={h - B} stroke="var(--line2)" />
            {hp?.value != null && (
              <circle
                cx={x(hover.i)}
                cy={y(hp.value)}
                r="3.6"
                fill="var(--ink)"
                stroke="var(--panel)"
                strokeWidth="1.5"
              />
            )}
          </g>
        )}
      </svg>
      {hover && hp && (
        <div id="ctip" style={tipStyle}>
          <h5>{night ? `Đêm ${fDate(hp.ts)}` : fDateTime(hp.ts)}</h5>
          <div>
            <i style={{ background: "var(--ink)" }} />
            {night ? CHART_LEGEND.night : CHART_LEGEND.value}
            <b>{hp.value == null ? "--" : `${f1(hp.value)} ${series.unit}`}</b>
          </div>
          {extraLines.map((l) => (
            <div key={l.name}>
              <i style={{ background: l.color }} />
              {l.name}
              <b>{l.values[hover.i] == null ? "--" : f1(l.values[hover.i])}</b>
            </div>
          ))}
          {!plain && hp.lower != null && hp.upper != null && (
            <div className="bd">
              {CHART_LEGEND.band}
              <b>
                {f1(hp.lower)} đến {f1(hp.upper)}
              </b>
            </div>
          )}
          {!hp.enough_data && <div className="bd">{CHART_LEGEND.gap}</div>}
        </div>
      )}
    </div>
  )
}

/** Chú giải đi kèm: chỉ hiện mục có trong chuỗi. */
export function SeriesLegend({ series, plain }: { series: Series; plain?: boolean }) {
  const p = series.points
  const night = series.grain === "night"
  return (
    <Legend
      items={[
        { color: "var(--ink)", label: night ? CHART_LEGEND.night : CHART_LEGEND.value },
        ...(plain
          ? []
          : [
              { color: "var(--pipe)", label: CHART_LEGEND.normal },
              { color: "var(--pipe)", label: CHART_LEGEND.band, kind: "band" as const },
            ]),
        ...(series.fixed_upper != null || series.fixed_lower != null
          ? [{ color: "var(--red)", label: CHART_LEGEND.fixed, kind: "dash" as const }]
          : []),
        ...(p.some((x) => x.is_anomaly)
          ? [{ color: "var(--red)", label: CHART_LEGEND.anomaly, kind: "dot" as const }]
          : []),
        ...(p.some((x) => x.event_code)
          ? [{ color: "var(--leak)", label: CHART_LEGEND.event, kind: "band" as const }]
          : []),
        ...(series.op_log_spans.length
          ? [{ color: "var(--ochre)", label: CHART_LEGEND.op, kind: "band" as const }]
          : []),
        ...(p.some((x) => !x.enough_data)
          ? [{ color: "var(--gap)", label: CHART_LEGEND.gap, kind: "band" as const }]
          : []),
      ]}
    />
  )
}
