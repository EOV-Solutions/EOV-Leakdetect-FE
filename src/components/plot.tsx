/** Phần dùng chung của các biểu đồ cột, bản đồ nhiệt, biểu đồ chấm: bề rộng khung, trục tung, cột, ô rê chuột, chú giải. */

import { type ReactNode, useLayoutEffect, useState } from "react"
import { createPortal } from "react-dom"
import { f0, f1, f2 } from "@/core/format"

/** Lề trái (số trục tung), lề phải: chung cho mọi biểu đồ của một tab để các cột ngày thẳng hàng nhau. */
export const L = 44
export const R = 18
/** Khe giữa hai mảng màu cạnh nhau. */
export const GAP = 2
/** Bề rộng lớn nhất của một cột; khung rộng thì cột được to hơn. */
export const barMax = (w: number) => (w > WIDE ? 40 : 24)
/** Khung rộng hơn mức này thì hình cao lên theo, tối đa 1,5 lần, để kéo rộng ra là thấy rõ hơn. */
const WIDE = 760
export const tall = (h: number, w: number) => Math.round(h * Math.min(1.5, Math.max(1, w / WIDE)))
const TIP_W = 340

/** Bề rộng của khung vẽ, đo lại mỗi khi khung đổi cỡ hoặc vừa có trở lại (trống → có số). */
export function useWidth(): [(el: HTMLDivElement | null) => void, number] {
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  const [w, setW] = useState(360)
  useLayoutEffect(() => {
    if (!el) return
    const fit = () => setW(Math.max(240, Math.round(el.clientWidth)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [setEl, w]
}

/** Các mốc tròn của trục tung, phủ hết lo – hi. */
export function nice(lo: number, hi: number, n: number) {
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

export interface Scale {
  ticks: number[]
  y: (v: number) => number
}

export function scale(lo: number, hi: number, n: number, top: number, h: number): Scale {
  const ticks = nice(lo, hi, n)
  const [a, z] = [ticks[0], ticks[ticks.length - 1]]
  return { ticks, y: (v) => top + h - ((v - a) / (z - a)) * h }
}

/** Số trên trục: ít chữ số nhất mà các mốc vẫn khác nhau. */
export const tickText = (ticks: number[]) => {
  const whole = (k: number) => ticks.every((t) => Math.abs(t * k - Math.round(t * k)) < 1e-6)
  return whole(1) ? f0 : whole(10) ? f1 : f2
}

/** Trục tung của một phần; tên và đơn vị nằm trên mốc cao nhất. */
export function Grid({ s, w, name, unit }: { s: Scale; w: number; name?: string; unit: string }) {
  const last = s.ticks[s.ticks.length - 1]
  const text = tickText(s.ticks)
  return (
    <>
      {s.ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={w - R} y1={s.y(t)} y2={s.y(t)} stroke={t === 0 ? "var(--line2)" : "var(--line)"} />
          <text x={L - 6} y={s.y(t) + 3.5} textAnchor="end">
            {text(t)}
          </text>
        </g>
      ))}
      <text x={L - 30} y={s.y(last) - 14} className="bsub">
        {name} <tspan>{name ? `(${unit})` : unit}</tspan>
      </text>
    </>
  )
}

/** Một đoạn cột từ y0 tới y1, bo góc ở đầu xa trục. `cut`: chừa khe với đoạn chồng tiếp theo. */
export function Bar({
  x,
  w,
  y0,
  y1,
  cut,
  both,
  color,
}: {
  x: number
  w: number
  y0: number
  y1: number
  cut?: boolean
  /** Cột nổi (thấp nhất – cao nhất): bo cả hai đầu. */
  both?: boolean
  color: string
}) {
  if (both) {
    const h = Math.max(2, Math.abs(y1 - y0))
    return <rect x={x} y={Math.min(y0, y1)} width={w} height={h} rx={Math.min(4, w / 2, h / 2)} fill={color} />
  }
  const dir = y1 < y0 ? -1 : 1
  const len = Math.abs(y1 - y0)
  const end = cut && len > GAP + 0.5 ? y1 - dir * GAP : y1
  const r = cut ? 0 : Math.min(4, w / 2, Math.abs(end - y0))
  return (
    <path
      fill={color}
      d={`M${x},${y0}V${end - dir * r}q0,${dir * r} ${r},${dir * r}h${w - 2 * r}q${r},0 ${r},${-dir * r}V${y0}Z`}
    />
  )
}

/** Ô rê chuột có từ hai số cùng đơn vị m³/h hoặc m: đơn vị ghi chung ở dòng cuối. Còn lại thì ghi ngay cạnh số. */
export const sharedUnit = (unit: string, rows: number) => rows > 1 && (unit === "m³/h" || unit === "m")
export const withUnit = (text: string, unit: string) =>
  text === "--" ? text : unit === "%" ? `${text}%` : `${text} ${unit}`

/** `height`: chiều cao ước tính, để ô không tràn mép dưới màn hình. */
export function Tip({
  at,
  name,
  unit,
  height,
  children,
}: {
  at: { x: number; y: number }
  name: string
  unit?: string
  height: number
  children: ReactNode
}) {
  return createPortal(
    <div
      id="ctip"
      style={{
        display: "block",
        top: Math.max(8, Math.min(at.y + 14, window.innerHeight - height)),
        // Sát mép phải thì mở sang trái con trỏ.
        ...(at.x + 14 + TIP_W > window.innerWidth ? { right: window.innerWidth - at.x + 14 } : { left: at.x + 14 }),
      }}
    >
      <h5>{name}</h5>
      {children}
      {unit && <div className="un">Đơn vị: {unit}</div>}
    </div>,
    document.body,
  )
}

export function TipLine({ color, label, value }: { color?: string; label: string; value: string }) {
  return (
    <div>
      {color && <i style={{ background: color }} />}
      <span>{label}</span>
      <b>{value}</b>
    </div>
  )
}

export const OFF_COLOR = "color-mix(in srgb,var(--gap) 26%,var(--panel))"

/** Chú giải dạng ô màu, một hàng. */
export function Swatches({ items }: { items: { color: string; label: string; dot?: boolean; tick?: boolean }[] }) {
  return (
    <div className="blg">
      <div>
        {items.map((x) => (
          <span key={x.label}>
            <i className={x.dot ? "dot" : x.tick ? "tick" : undefined} style={{ background: x.color }} />
            {x.label}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Cột đang trỏ. */
export interface Hover {
  i: number
  x: number
  y: number
}
