/**
 * Nước vào, nước ra, còn lại của một DMA, trung bình từng giờ (màn Bản đồ /map, khung DMA, tab Đồng hồ).
 * Trên: mỗi giờ hai cột cạnh nhau, vào và ra, mỗi cột chồng theo đồng hồ. Dưới: còn lại, trục riêng vì nhỏ hơn nhiều.
 * Vùng không có đồng hồ ra thì chỉ có cột vào, và hai phần cao bằng nhau.
 */

import { type PointerEvent, useId, useMemo, useState } from "react"
import { useDmaBalance } from "@/api/queries"
import type { DmaBalance } from "@/api/types"
import { Bar, barMax, GAP, Grid, type Hover, L, R, scale, Tip, tall, useWidth } from "@/components/plot"
import { TimeAxis } from "@/components/SeriesChart"
import { SignTag } from "@/components/Tag"
import { Empty, QueryState } from "@/components/ui"
import { useZoom } from "@/components/useZoom"
import { f1, f2, fDateTime, fTime } from "@/core/format"
import { BALANCE, CHART_LEGEND, SIGN } from "@/core/labels"
import { ChartCard, Stats, Waiting } from "./card"
import type { Range } from "./charts"
import { floorTo, iso } from "./grid"
import { average, HOUR, planOf } from "./stats"

const UNIT = "m³/h"
const TOP = 24
/** Chiều cao phần vào – ra, khoảng giữa hai phần, phần còn lại, trục thời gian. */
const H1 = 150
const MID = 40
const H2 = 64
const AXIS_H = 42
const FRAME = HOUR / 4
const HOUR_STEPS = [1, 2, 3, 6, 12]
/** Cột hẹp hơn mức này thì vẽ phẳng, không bo góc, không chừa khe. */
const THIN = 8

const NET_COLOR = "var(--dv)"
export function BalanceCard({ dmaId, r, colors }: { dmaId: string; r: Range; colors: Map<string, string> }) {
  const plan = planOf(r, HOUR)
  const q = useDmaBalance(dmaId, iso(plan.from), iso(plan.to))
  const hours = useMemo(() => q.data && hourly(q.data), [q.data])
  if (q.isPending) return <Waiting title={BALANCE.title} height={TOP + H1 + MID + H2 + AXIS_H} />
  return (
    <QueryState q={q}>
      {(b) => (
        <ChartCard
          title={BALANCE.title}
          legend={<span className="bstep">Trung bình mỗi giờ</span>}
          busy={q.isPlaceholderData}
          stats={
            b.net.length > 0 && (
              <Stats
                items={[
                  { label: `${SIGN[1].label} trung bình`, value: b.avg_in, unit: UNIT },
                  ...(b.meters.some((m) => m.sign === -1)
                    ? [{ label: `${SIGN[-1].label} trung bình`, value: b.avg_out, unit: UNIT }]
                    : []),
                  { label: `${BALANCE.net} trung bình`, value: b.avg_net, unit: UNIT },
                ]}
              />
            )
          }
        >
          {b.net.length ? (
            <BalanceChart b={hours ?? b} colors={b.meters.map((m) => colors.get(m.meter_code) ?? "var(--off)")} />
          ) : (
            <Empty />
          )}
        </ChartCard>
      )}
    </QueryState>
  )
}

type Values = (number | null)[]

/**
 * Gom từng khung 15 phút thành từng giờ. Trung bình trên những khung mà mọi đồng hồ cùng có số, nên vào − ra luôn bằng
 * còn lại; giờ thiếu khung thì vào, ra, còn lại để trống, đồng hồ nào riêng nó đủ số thì vẫn có số của nó.
 */
function hourly(b: DmaBalance): DmaBalance {
  if (!b.from) return b
  const t0 = Date.parse(b.from)
  const first = floorTo(t0, HOUR)
  const n = Math.ceil((t0 + b.net.length * FRAME - first) / HOUR)
  const shift = (t0 - first) / FRAME
  const of = (xs: Values): Values =>
    Array.from({ length: n }, (_, h) => {
      const ys = xs.slice(Math.max(0, h * 4 - shift), h * 4 - shift + 4)
      return ys.length === 4 && ys.every((v) => v != null) ? average(ys.map((value) => ({ value }))) : null
    })
  return { ...b, from: iso(first), flows: b.flows.map(of), in: of(b.in), out: of(b.out), net: of(b.net) }
}

/** `colors`: màu của từng đồng hồ, cùng thứ tự với b.meters. */
function BalanceChart({ b, colors }: { b: DmaBalance; colors: string[] }) {
  const [box, w] = useWidth()
  const clip = `bc${useId().replace(/[^\w-]/g, "")}`
  const [at, setAt] = useState<Hover | null>(null)
  const { meters, net } = b
  const n = net.length
  const t0 = Date.parse(b.from ?? "")
  // z.xAt(i): mép trái của cột thứ i.
  const z = useZoom(n + 1, w, `${b.from}${n}`)
  const slot = (w - L - R) / (z.b - z.a)
  const signs = ([1, -1] as const).filter((s) => meters.some((m) => m.sign === s))
  // Không có đồng hồ ra thì còn lại bằng đúng vào: hai phần cao bằng nhau, cùng thang số.
  const same = !signs.includes(-1)
  const [h1, h2] = (same ? [(H1 + H2) / 2, (H1 + H2) / 2] : [H1, H2]).map((v) => tall(v, w))
  const top2 = TOP + h1 + MID
  const bottom = top2 + h2
  const h = bottom + AXIS_H
  // Hàng trăm giờ: chỉ vẽ lại khi số, khoảng xem hay cỡ khung đổi, không theo từng lần rê chuột.
  // biome-ignore lint/correctness/useExhaustiveDependencies: xAt, slot chỉ phụ thuộc z.a, z.b, w
  const { up, down, gaps, body } = useMemo(() => {
    const i0 = Math.max(0, Math.floor(z.a))
    const i1 = Math.min(n, Math.ceil(z.b))
    const seen = Array.from({ length: i1 - i0 }, (_, k) => i0 + k)
    const have = seen.filter((i) => net[i] != null)
    const stacks = have.flatMap((i) => signs.map((s, k) => ({ i, k, segs: stack(b, i, s) })))
    let [hi, lo] = [0, 0]
    for (const { segs } of stacks)
      for (const g of segs) {
        hi = Math.max(hi, g.y0, g.y1)
        lo = Math.min(lo, g.y0, g.y1)
      }
    const nets = have.map((i) => net[i] as number)
    const up = scale(lo, hi || 1, 4, TOP, h1)
    const down = scale(Math.min(0, ...nets), Math.max(0, ...nets) || 1, same ? 4 : 2, top2, h2)
    const thin = slot < THIN
    const gap = thin ? 0 : GAP
    const most = barMax(w)
    const band = Math.min(slot * (thin ? 0.9 : 0.74), signs.length * most + GAP)
    const bw = (band - gap * (signs.length - 1)) / signs.length
    const mid = (i: number) => z.xAt(i + 0.5)
    const one = Math.min(band, most)
    const bars = [
      ...stacks.flatMap(({ i, k, segs }) =>
        segs.map((g) => ({
          key: `${i}-${g.k}`,
          x: mid(i) - band / 2 + k * (bw + gap),
          w: bw,
          y0: up.y(g.y0),
          y1: up.y(g.y1),
          cut: !g.end,
          color: colors[g.k],
        })),
      ),
      ...have.map((i) => ({
        key: `${i}-net`,
        x: mid(i) - one / 2,
        w: one,
        y0: down.y(0),
        y1: down.y(net[i] ?? 0),
        cut: false,
        color: NET_COLOR,
      })),
    ]
    // Cột mảnh: gom mọi cột cùng màu vào một nét vẽ cho nhẹ.
    const flat = new Map<string, string>()
    if (thin)
      for (const x of bars)
        flat.set(
          x.color,
          `${flat.get(x.color) ?? ""}M${x.x.toFixed(2)} ${x.y0.toFixed(1)}V${x.y1.toFixed(1)}h${x.w.toFixed(2)}V${x.y0.toFixed(1)}Z`,
        )
    return {
      up,
      down,
      gaps: seen
        .filter((i) => net[i] == null)
        .map((i) => <rect key={i} x={z.xAt(i)} y={TOP} width={slot} height={bottom - TOP} className="boff" />),
      body: thin
        ? [...flat].map(([color, d]) => <path key={color} d={d} fill={color} />)
        : bars.map(({ key, ...x }) => <Bar key={key} {...x} />),
    }
  }, [b, colors, w, z.a, z.b, h1, h2])

  const vx = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return ((e.clientX - r.left) / r.width) * w
  }
  const from = t0 + z.a * HOUR
  const to = t0 + z.b * HOUR
  const perHour = ((w - L - R) / (to - from)) * HOUR
  const on = at && at.i < n ? at : null
  const hourAt = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(z.a + ((v - L) / (w - L - R)) * (z.b - z.a))))

  return (
    <>
      <div className="blg">
        {signs.map((s) => (
          <div key={s}>
            <SignTag sign={s} />
            {meters.map((m, k) =>
              m.sign === s ? (
                <span key={m.meter_code}>
                  <i style={{ background: colors[k] }} />
                  {m.name}
                </span>
              ) : null,
            )}
          </div>
        ))}
        {net.some((v) => v == null) && (
          <div>
            <span>
              <i className="off" />
              {CHART_LEGEND.gap}
            </span>
          </div>
        )}
      </div>
      <div ref={box} className="cbox">
        <svg
          className="chart"
          viewBox={`0 0 ${w} ${h}`}
          width={w}
          height={h}
          role="img"
          aria-label={BALANCE.title}
          {...z.props}
          onPointerDown={(e) => z.start(vx(e))}
          onPointerUp={z.end}
          onPointerMove={(e) => setAt(z.pan(e, vx(e)) ? null : { i: hourAt(vx(e)), x: e.clientX, y: e.clientY })}
          onPointerLeave={() => {
            z.end()
            setAt(null)
          }}
        >
          <clipPath id={clip}>
            <rect x={L} y={0} width={w - L - R} height={h} />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            {on && <rect x={z.xAt(on.i)} y={TOP} width={slot} height={bottom - TOP} className="bhov" />}
            {gaps}
          </g>
          <Grid s={up} w={w} unit={UNIT} name={signs.map((s) => SIGN[s].label).join(", ")} />
          <Grid s={down} w={w} unit={UNIT} name={BALANCE.net} />
          <g clipPath={`url(#${clip})`}>{body}</g>
          <TimeAxis
            t0={from}
            t1={to}
            hourStep={HOUR_STEPS.find((k) => k * perHour >= 46) ?? null}
            xAt={(t) => z.xAt((t - t0) / HOUR)}
            top={bottom}
            h={h}
            plotTop={TOP}
          />
        </svg>
      </div>
      {on && (
        <Tip
          at={on}
          name={`${fDateTime(iso(t0 + on.i * HOUR))} – ${fTime(iso(t0 + (on.i + 1) * HOUR))}`}
          unit={UNIT}
          height={110 + signs.length * 38 + meters.length * 22}
        >
          <BarRows
            x={{ meters: b.flows.map((f) => f[on.i]), in: b.in[on.i], out: b.out[on.i], net: net[on.i] }}
            meters={meters}
            colors={colors}
            signs={signs}
          />
        </Tip>
      )}
    </>
  )
}

/** Các đoạn chồng lên nhau của một chiều ở giờ thứ i: từ y0 tới y1. Số âm chồng xuống dưới 0. */
function stack(b: DmaBalance, i: number, sign: 1 | -1) {
  let [pos, neg] = [0, 0]
  const out: { k: number; y0: number; y1: number; end: boolean }[] = []
  b.meters.forEach((m, k) => {
    const v = b.flows[k][i]
    if (m.sign !== sign || !v) return
    const y0 = v > 0 ? pos : neg
    if (v > 0) pos += v
    else neg += v
    out.push({ k, y0, y1: y0 + v, end: false })
  })
  for (const s of out) s.end = s.y1 === pos || s.y1 === neg
  return out
}

/** Mỗi chiều: tổng, rồi từng đồng hồ. Phần trăm: so với tổng nước vào của cùng lúc đó. */
function BarRows({
  x,
  meters,
  colors,
  signs,
}: {
  x: { meters: Values; in: number | null; out: number | null; net: number | null }
  meters: DmaBalance["meters"]
  colors: string[]
  signs: (1 | -1)[]
}) {
  const share = (v: number | null | undefined) =>
    x.in && x.in > 0 ? <em>{v == null ? "" : `${f1((v / x.in) * 100)}%`}</em> : null
  return (
    <>
      {signs.map((s) => {
        const mine = meters.flatMap((m, k) => (m.sign === s ? [{ ...m, k }] : []))
        return (
          <div key={s} className="bgrp">
            <div className="bsum">
              <span style={{ color: SIGN[s].color }}>{SIGN[s].label}</span>
              <b>{f2(s === 1 ? x.in : x.out)}</b>
              {share(s === 1 ? x.in : x.out)}
            </div>
            {mine.map((m) => (
              <div key={m.meter_code}>
                <i style={{ background: colors[m.k] }} />
                <span>{m.name}</span>
                <b className={x.net == null && x.meters[m.k] == null ? "miss" : undefined}>
                  {x.net == null && x.meters[m.k] == null ? CHART_LEGEND.gap : f2(x.meters[m.k])}
                </b>
                {share(x.meters[m.k])}
              </div>
            ))}
          </div>
        )
      })}
      <div className="bsum">
        <span style={{ color: NET_COLOR }}>{BALANCE.net}</span>
        <b>{f2(x.net)}</b>
        {share(x.net)}
      </div>
    </>
  )
}
