/** Biểu đồ cột: mỗi mục (ngày, giờ, mức) một hay nhiều cột cạnh nhau, hoặc chồng nhau. Số âm đi xuống dưới 0. */

import { type PointerEvent, useState } from "react"
import { f2 } from "@/core/format"
import { CHART_LEGEND } from "@/core/labels"
import {
  Bar,
  barMax,
  GAP,
  Grid,
  type Hover,
  L,
  OFF_COLOR,
  R,
  Swatches,
  scale,
  sharedUnit,
  Tip,
  TipLine,
  tall,
  useWidth,
  withUnit,
} from "./plot"
import { TimeAxis } from "./SeriesChart"

export interface ColumnSeries {
  name: string
  color: string
  values: (number | null)[]
  /** Có thì cột chạy từ low tới values (thấp nhất – cao nhất), trục tung không cần từ 0. */
  low?: (number | null)[]
  lowName?: string
  /** Màu riêng của từng cột. */
  colors?: (string | undefined)[]
  /** Chữ ở ô rê chuột thay cho số của cột. */
  text?: (i: number) => string
}

const TOP = 24
const HOUR = 3600e3

export function Columns({
  labels,
  titles = labels,
  time,
  series,
  level,
  stacked,
  unit,
  fmt = f2,
  height: H = 180,
  legend,
  fromStart,
  extra,
  ariaLabel,
}: {
  /** Chữ dưới trục và ở đầu ô rê chuột của từng mục. */
  labels: string[]
  titles?: string[]
  /** Mỗi cột một giờ, từ lúc này (ms): trục ghi giờ và ngày thay cho labels. */
  time?: number
  series: ColumnSeries[]
  /** Vạch ngang trên từng cột: trung bình, mức bình thường. `of`: chỉ trên cột của chuỗi thứ mấy. */
  level?: { name: string; color: string; values: (number | null)[]; of?: number }
  stacked?: boolean
  unit: string
  fmt?: (v: number | null | undefined) => string
  height?: number
  /** Chú giải thay cho tên các chuỗi (khi màu chia theo từng cột). */
  legend?: { color: string; label: string }[]
  /** Bớt chữ dưới trục thì giữ mục đầu (giờ trong ngày); mặc định giữ mục cuối (ngày gần nhất). */
  fromStart?: boolean
  /** Dòng thêm ở ô rê chuột. */
  extra?: (i: number) => { label: string; value: string }[]
  ariaLabel: string
}) {
  const [box, w] = useWidth()
  const height = tall(H, w)
  const [at, setAt] = useState<Hover | null>(null)
  const n = labels.length
  const slot = (w - L - R) / Math.max(1, n)
  const groups = stacked ? 1 : series.length
  const gap = slot < 12 ? 1 : GAP
  const band = Math.min(slot * 0.76, groups * barMax(w) + gap * (groups - 1))
  const bw = Math.max(0.8, (band - gap * (groups - 1)) / groups)
  const cx = (i: number) => L + (i + 0.5) * slot
  const off = (i: number) => series.every((s) => s.values[i] == null)
  const floating = series.some((s) => s.low)

  const tops = labels.map((_, i) => (stacked ? series.reduce((a, s) => a + (s.values[i] ?? 0), 0) : 0))
  const all = [
    ...(stacked ? tops : series.flatMap((s) => [...s.values, ...(s.low ?? [])])),
    ...(level?.values ?? []),
  ].filter((v): v is number => v != null)
  // Không có số nào thì thang nào cũng được: phía dưới chỉ hiện "Không có dữ liệu".
  const lo = all.length ? Math.min(...all) : 0
  const hi = all.length ? Math.max(...all) : 1
  const axis = time == null ? 22 : 42
  const h = height - TOP - axis
  /** Một cột mỗi mục và đủ chỗ thì ghi luôn số. */
  const numbered = groups === 1 && !floating && !level && slot >= 36
  let s = floating
    ? scale(lo - (hi - lo) * 0.05, hi + (hi - lo) * 0.05 || hi + 1, 4, TOP, h)
    : scale(Math.min(0, lo), Math.max(0, hi) || (lo < 0 ? 0 : 1), 4, TOP, h)
  // Cột âm chạm đáy thì số dưới cột đè lên chữ ngày: hạ trục thêm một nấc.
  if (lo < 0 && numbered && s.y(lo) + 16 > TOP + h)
    s = scale(lo - (Math.max(0, hi) - lo) * 0.12, Math.max(0, hi), 4, TOP, h)
  const base = s.y(Math.max(0, s.ticks[0]))
  const longest = Math.max(...labels.map((x) => x.length))
  const every = [1, 2, 3, 4, 6, 7, 12, 14, 28].find((k) => k * slot >= longest * 6.4 + 8) ?? 28

  const items =
    legend ??
    (series.length > 1 || floating
      ? series.map((x) => ({ color: x.color, label: x.low ? `${x.lowName} – ${x.name.toLowerCase()}` : x.name }))
      : [])
  const missing = labels.some((_, i) => off(i))

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((((e.clientX - r.left) / r.width) * w - L) / slot)
    setAt(i >= 0 && i < n ? { i, x: e.clientX, y: e.clientY } : null)
  }

  const more = at && at.i < n && !off(at.i) ? (extra?.(at.i) ?? []) : []
  const shared = sharedUnit(unit, series.length + (floating ? 1 : 0) + (level ? 1 : 0) + more.length)
  const say = (v: number | null | undefined) => (shared ? fmt(v) : withUnit(fmt(v), unit))

  if (!all.length) return <div className="empty">Không có dữ liệu</div>
  return (
    <>
      {(items.length > 0 || level || missing) && (
        <Swatches
          items={[
            ...items,
            ...(level ? [{ color: level.color, label: level.name, tick: true }] : []),
            ...(missing ? [{ color: OFF_COLOR, label: CHART_LEGEND.gap }] : []),
          ]}
        />
      )}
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
          {at && <rect x={L + at.i * slot} y={TOP} width={slot} height={h} className="bhov" />}
          {labels.map((x, i) =>
            // biome-ignore lint/suspicious/noArrayIndexKey: mỗi vị trí là một mục
            off(i) ? <rect key={`${x}${i}`} x={L + i * slot} y={TOP} width={slot} height={h} className="boff" /> : null,
          )}
          <Grid s={s} w={w} unit={unit} />
          {labels.map((x, i) => {
            let sum = 0
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: mỗi vị trí là một mục
              <g key={`${x}${i}`}>
                {series.map((c, k) => {
                  const v = c.values[i]
                  if (v == null || (stacked && !v)) return null
                  const from = stacked ? s.y(sum) : c.low ? s.y(c.low[i] ?? v) : base
                  sum += v
                  return (
                    <Bar
                      key={c.name}
                      x={cx(i) - band / 2 + (stacked ? 0 : k * (bw + gap))}
                      w={bw}
                      y0={from}
                      y1={s.y(stacked ? sum : v)}
                      cut={stacked && sum < tops[i] - 1e-9}
                      both={!!c.low}
                      color={c.colors?.[i] ?? c.color}
                    />
                  )
                })}
                {level?.values[i] != null && (
                  <Level
                    x={cx(i) - band / 2 + (level.of ?? 0) * (bw + gap)}
                    w={level.of == null ? band : bw}
                    y={s.y(level.values[i] as number)}
                    color={level.color}
                    halo={level.of != null}
                  />
                )}
              </g>
            )
          })}
          {numbered &&
            labels.map((x, i) => {
              const v = stacked ? tops[i] : series[0].values[i]
              return !v || off(i) ? null : (
                <text
                  // biome-ignore lint/suspicious/noArrayIndexKey: mỗi vị trí là một mục
                  key={`${x}${i}`}
                  x={cx(i)}
                  y={v < 0 ? s.y(v) + 13 : s.y(v) - 4}
                  textAnchor="middle"
                  className="bval"
                >
                  {fmt(v)}
                </text>
              )
            })}
          {time != null && (
            <TimeAxis
              t0={time}
              t1={time + n * HOUR}
              hourStep={[1, 2, 3, 6, 12].find((k) => k * slot >= 44) ?? 12}
              xAt={(t) => L + ((t - time) / HOUR) * slot}
              top={TOP + h}
              h={height}
              plotTop={TOP}
            />
          )}
          {labels.map((x, i) =>
            time == null && (fromStart ? i : n - 1 - i) % every === 0 ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: mỗi vị trí là một mục
              <text key={`${x}${i}`} x={cx(i)} y={height - 6} textAnchor="middle" className="dayl">
                {x}
              </text>
            ) : null,
          )}
        </svg>
      </div>
      {at && at.i < n && (
        <Tip
          at={at}
          name={titles[at.i]}
          unit={shared && !off(at.i) ? unit : undefined}
          height={90 + (series.length + 4) * 22}
        >
          {off(at.i) ? (
            <TipLine label={CHART_LEGEND.gap} value="--" />
          ) : (
            series.map((c) => (
              <div key={c.name} className="tpair">
                <TipLine
                  color={c.colors?.[at.i] ?? c.color}
                  label={c.name}
                  value={c.text?.(at.i) ?? say(c.values[at.i])}
                />
                {c.low && <TipLine color={c.color} label={c.lowName ?? ""} value={say(c.low[at.i])} />}
              </div>
            ))
          )}
          {level && !off(at.i) && <TipLine color={level.color} label={level.name} value={say(level.values[at.i])} />}
          {more.map((x) => (
            <TipLine key={x.label} {...x} />
          ))}
        </Tip>
      )}
    </>
  )
}

/** Vạch ngang; `halo`: viền sáng để còn thấy khi nằm trong cột đậm màu. */
function Level({ x, w, y, color, halo }: { x: number; w: number; y: number; color: string; halo: boolean }) {
  const line = { x1: x - 1, x2: x + w + 1, y1: y, y2: y }
  return (
    <>
      {halo && <line {...line} stroke="var(--panel)" strokeWidth="5" />}
      <line {...line} stroke={color} strokeWidth="2" />
    </>
  )
}
