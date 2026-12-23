/**
 * Bảng màu: mỗi DMA hoặc đồng hồ một hàng, ngang là thời gian. Màu = lệch so với mức giữa cùng giờ của 7 ngày trước:
 * lưu lượng theo %, áp lực theo m. Trỏ vào ô thì hiện số, bấm một hàng thì mở ở màn Bản đồ.
 */

import { Link } from "@tanstack/react-router"
import { type CSSProperties, type PointerEvent, type ReactNode, useMemo, useState } from "react"
import { useAgainstUsual } from "@/api/queries"
import type { AgainstUsual, Dma, UsualOf } from "@/api/types"
import { Card, Empty, QueryState } from "@/components/ui"
import { f2, fDate, fDateTime, fPct, fSigned, fTime } from "@/core/format"
import { CHART_LEGEND, DMA_STATUS, NETWORK } from "@/core/labels"
import type { Linked } from "./CompareCharts"

/** Mép các bậc màu; dưới mép đầu là màu nền "như mọi khi". */
const EDGES = { "%": [20, 40, 70], m: [1, 3, 6] }
const HOUR = 3600e3
const DAY = 24 * HOUR
const VN = 7 * HOUR

type Unit = keyof typeof EDGES
type Row = AgainstUsual["rows"][number]

const diffOf = (r: Row, i: number, unit: Unit) => {
  const v = r.values[i]
  const u = r.usual[i]
  if (v == null || u == null || (unit === "%" && u <= 0)) return null
  return unit === "%" ? ((v - u) / u) * 100 : v - u
}

/** Bậc màu −3..3; null khi không so được. */
const levelOf = (d: number | null, unit: Unit) =>
  d == null ? null : Math.sign(d) * EDGES[unit].filter((e) => Math.abs(d) >= e).length

const fill = (level: number) => (level ? `var(--${level < 0 ? "lo" : "hi"}${Math.abs(level)})` : "var(--mid)")

/** Mỗi bậc màu một nét vẽ gộp mọi ô liền nhau. */
function pathsOf(r: Row, unit: Unit): [number, string][] {
  const out = new Map<number, string>()
  let from = 0
  const at = (i: number) => (i < r.values.length ? levelOf(diffOf(r, i, unit), unit) : undefined)
  for (let i = 1; i <= r.values.length; i++) {
    const l = at(from)
    if (at(i) === l) continue
    if (l != null) out.set(l, `${out.get(l) ?? ""}M${from} 0H${i}V1H${from}Z`)
    from = i
  }
  return [...out]
}

/** Vạch và chữ trên trục: ngày; xem 24 giờ thì mỗi 3 giờ. `at`, `mid` tính theo phần của trục. */
function ticksOf(from: number, to: number) {
  const step = to - from <= DAY ? 3 * HOUR : DAY
  const skip = Math.ceil((to - from) / step / 8.5)
  const out: { at: number; mid: number; text: string }[] = []
  for (let t = Math.floor((from + VN) / step) * step - VN, k = 0; t < to; t += step, k++) {
    const a = Math.max(t, from)
    const b = Math.min(t + step, to)
    const iso = new Date(t).toISOString()
    if (step < DAY) {
      if (t >= from) out.push({ at: (t - from) / (to - from), mid: (t - from) / (to - from), text: fTime(iso) })
    } else if (k % skip === 0 && b - a > step * 0.55)
      out.push({ at: (a - from) / (to - from), mid: ((a + b) / 2 - from) / (to - from), text: fDate(iso) })
  }
  return out
}

export function HeatCard({
  title,
  extra,
  of,
  days,
  order,
  dmas,
  ...linked
}: {
  title: string
  extra?: ReactNode
  of: UsualOf
  days: string
  /** Thứ tự các hàng. */
  order: string[]
  /** Có khi mỗi hàng là một DMA: chấm màu trạng thái trước tên. */
  dmas?: Dma[]
} & Linked) {
  const q = useAgainstUsual(days, of)
  return (
    <Card title={title} extra={extra} className={`cmp heat${q.isPlaceholderData ? " busy" : ""}`}>
      <QueryState q={q} height={230}>
        {(d) => (d.from && d.rows.length ? <Heat d={d} of={of} order={order} dmas={dmas} {...linked} /> : <Empty />)}
      </QueryState>
    </Card>
  )
}

function Heat({
  d,
  of,
  order,
  dmas,
  syncTs,
  onHoverTs,
}: { d: AgainstUsual; of: UsualOf; order: string[]; dmas?: Dma[] } & Linked) {
  const unit: Unit = of === "meter_pressure" ? "m" : "%"
  const from = Date.parse(d.from ?? "")
  const to = Date.parse(d.to ?? "")
  const step = d.step_minutes * 60e3
  const n = Math.round((to - from) / step)
  const [hover, setHover] = useState<{ id: string; i: number; x: number; y: number } | null>(null)
  const rows = useMemo(() => {
    const at = new Map(order.map((id, i) => [id, i]))
    return [...d.rows]
      .sort((a, b) => (at.get(a.id) ?? order.length) - (at.get(b.id) ?? order.length))
      .map((r) => ({ r, paths: pathsOf(r, unit) }))
  }, [d, order, unit])
  const ticks = useMemo(() => ticksOf(from, to), [from, to])
  const cell = syncTs ? Math.floor((Date.parse(syncTs) - from) / step) : -1
  const h = hover && rows.find((x) => x.r.id === hover.id)?.r
  const diff = h && diffOf(h, hover.i, unit)
  const start = hover && from + hover.i * step

  const onMove = (e: PointerEvent, id: string) => {
    const b = e.currentTarget.getBoundingClientRect()
    const i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - b.left) / b.width) * n)))
    setHover({ id, i, x: e.clientX, y: e.clientY })
    onHoverTs(new Date(from + i * step).toISOString())
  }
  const leave = () => {
    setHover(null)
    onHoverTs(null)
  }
  return (
    <>
      <div className="hlg">
        <span>{NETWORK.against}</span>
        <Scale unit={unit} />
      </div>
      <div
        className="hbox"
        style={{ "--rh": `${Math.max(20, Math.min(38, Math.round(210 / rows.length)))}px` } as CSSProperties}
      >
        <div className="hrows" onPointerLeave={leave}>
          {rows.map(({ r, paths }) => {
            const status = dmas?.find((x) => x.dma_id === r.id)?.map_status
            return (
              <Link
                key={r.id}
                to="/map"
                search={dmas ? { dma: r.id } : { meter: r.id }}
                className={`hrow${hover?.id === r.id ? " on" : ""}`}
              >
                <span className="hn" title={r.name}>
                  {status && <i style={{ background: DMA_STATUS[status].color }} />}
                  <b>{r.name}</b>
                </span>
                <span className="hs" onPointerMove={(e) => onMove(e, r.id)}>
                  <svg viewBox={`0 0 ${n} 1`} preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true">
                    {paths.map(([l, p]) => (
                      <path key={l} d={p} fill={fill(l)} />
                    ))}
                  </svg>
                </span>
              </Link>
            )
          })}
          <div className="hgrid" aria-hidden="true">
            {ticks.map((t) => t.at > 0 && <i key={t.text} style={{ left: `${t.at * 100}%` }} />)}
            {cell >= 0 && cell < n && <u style={{ left: `${(cell / n) * 100}%`, width: `${100 / n}%` }} />}
          </div>
        </div>
        <div className="hax" aria-hidden="true">
          <div>
            {ticks.map((t, i) => (
              <span
                key={t.text}
                className={i % 2 ? "alt" : undefined}
                style={{ left: `clamp(17px, ${t.mid * 100}%, 100% - 17px)` }}
              >
                {t.text}
              </span>
            ))}
          </div>
        </div>
      </div>
      {h && start && (
        <div
          id="ctip"
          style={{
            left: Math.max(8, Math.min(hover.x + 14, window.innerWidth - 270)),
            top: hover.y + 190 > window.innerHeight ? hover.y - 172 : hover.y + 16,
          }}
        >
          <h5>{h.name}</h5>
          <div className="bd">
            {fDateTime(new Date(start).toISOString())} – {fTime(new Date(start + step).toISOString())}
          </div>
          <Tip label={unit === "m" ? NETWORK.measure.pressure : NETWORK.measure.flow} value={f2(h.values[hover.i])} />
          <Tip label={NETWORK.usual} value={f2(h.usual[hover.i])} />
          <Tip
            label={diff != null && diff < 0 ? NETWORK.lower : NETWORK.higher}
            value={unit === "%" ? fPct(diff) : diff == null ? "--" : `${fSigned(diff)} m`}
          />
          <div className="un">Đơn vị: {unit === "m" ? "m" : "m³/h"}</div>
        </div>
      )}
    </>
  )
}

const Tip = ({ label, value }: { label: string; value: string }) => (
  <div className="tr">
    <span>{label}</span>
    <b>{value}</b>
  </div>
)

/** Thang màu có ghi số ở mép các bậc. */
function Scale({ unit }: { unit: Unit }) {
  const e = EDGES[unit]
  const marks = [...e.map((x) => -x).reverse(), ...e]
  return (
    <span className="hscale">
      {NETWORK.lower}
      <span>
        {[-3, -2, -1, 0, 1, 2, 3].map((l, i) => (
          <i key={l} style={{ background: fill(l) }}>
            {i < marks.length && <small>{marks[i] < 0 ? `−${-marks[i]}` : marks[i]}</small>}
          </i>
        ))}
      </span>
      {NETWORK.higher} ({unit})
      <em>
        <i className="nodata" />
        {CHART_LEGEND.gap}
      </em>
    </span>
  )
}
