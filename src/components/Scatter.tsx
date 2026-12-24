/** Biểu đồ chấm: mỗi chấm một giờ, hai số đo của cùng một lúc. */

import { type PointerEvent, useMemo, useState } from "react"
import { f2 } from "@/core/format"
import { Grid, type Hover, L, R, Swatches, scale, Tip, TipLine, tall, tickText, useWidth } from "./plot"

export interface Dot {
  x: number
  y: number
  title: string
  group: number
}

const TOP = 24
const AXIS = 36

export function Scatter({
  dots,
  groups,
  xName,
  yName,
  xUnit,
  yUnit,
  height: H = 240,
  ariaLabel,
}: {
  dots: Dot[]
  /** Nhóm sau vẽ đè lên nhóm trước. */
  groups: { name: string; color: string }[]
  xName: string
  yName: string
  xUnit: string
  yUnit: string
  height?: number
  ariaLabel: string
}) {
  const [box, w] = useWidth()
  const height = tall(H, w)
  const [at, setAt] = useState<Hover | null>(null)
  const h = height - TOP - AXIS
  const { sx, sy, ticks, body } = useMemo(() => {
    const xs = dots.map((d) => d.x)
    const ys = dots.map((d) => d.y)
    const pad = (Math.max(...ys) - Math.min(...ys)) * 0.06 || 1
    const sy = scale(Math.min(...ys) - pad, Math.max(...ys) + pad, 4, TOP, h)
    const across = scale(Math.min(0, ...xs), Math.max(...xs) || 1, 6, 0, 1)
    const sx = (v: number) => L + (1 - across.y(v)) * (w - L - R)
    const body = [...dots]
      .sort((a, b) => a.group - b.group)
      .map((d) => (
        <circle
          key={d.title}
          cx={sx(d.x).toFixed(1)}
          cy={sy.y(d.y).toFixed(1)}
          r={d.group ? 3.6 : 2.8}
          fill={groups[d.group].color}
          fillOpacity={d.group ? 0.95 : 0.38}
          stroke={d.group ? "var(--panel)" : "none"}
        />
      ))
    return { sx, sy, ticks: across.ticks, body }
  }, [dots, groups, w, h])

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - b.left) / b.width) * w
    const py = ((e.clientY - b.top) / b.height) * height
    let best = -1
    let far = 18 ** 2
    dots.forEach((d, i) => {
      const k = (sx(d.x) - px) ** 2 + (sy.y(d.y) - py) ** 2
      if (k < far) {
        far = k
        best = i
      }
    })
    setAt(best < 0 ? null : { i: best, x: e.clientX, y: e.clientY })
  }
  const on = at ? dots[at.i] : undefined
  const text = tickText(ticks)
  return (
    <>
      <Swatches items={groups.map((g) => ({ color: g.color, label: g.name, dot: true }))} />
      <div ref={box} className="cbox">
        <svg
          className="chart"
          viewBox={`0 0 ${w} ${height}`}
          width={w}
          height={height}
          role="img"
          aria-label={ariaLabel}
          onPointerMove={onMove}
          onPointerLeave={() => setAt(null)}
        >
          <Grid s={sy} w={w} name={yName} unit={yUnit} />
          {ticks.map((t) => (
            <text key={t} x={sx(t)} y={TOP + h + 16} textAnchor="middle">
              {text(t)}
            </text>
          ))}
          <text x={w - R} y={height - 4} textAnchor="end" className="bsub">
            {xName} <tspan>({xUnit})</tspan>
          </text>
          {body}
          {on && (
            <circle
              cx={sx(on.x)}
              cy={sy.y(on.y)}
              r="5.5"
              fill={groups[on.group].color}
              stroke="var(--ink)"
              strokeWidth="1.5"
            />
          )}
        </svg>
      </div>
      {at && on && (
        <Tip at={at} name={on.title} height={130}>
          <TipLine label={xName} value={`${f2(on.x)} ${xUnit}`} />
          <TipLine label={yName} value={`${f2(on.y)} ${yUnit}`} />
        </Tip>
      )}
    </>
  )
}
