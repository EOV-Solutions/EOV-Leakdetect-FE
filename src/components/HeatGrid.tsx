/** Bản đồ nhiệt: mỗi cột một ngày, mỗi hàng một giờ (hoặc một đồng hồ); số càng lớn màu càng đậm. */

import { type PointerEvent, useMemo, useState } from "react"
import { CHART_LEGEND } from "@/core/labels"
import { L, OFF_COLOR, R, Tip, TipLine, tall, useWidth, withUnit } from "./plot"
import { TimeAxis } from "./SeriesChart"

const HOUR = 3600e3

function shadeOf(v: number, color: string, lo: number, hi: number) {
  const k = hi > lo ? Math.max(0, Math.min(1, (v - lo) / (hi - lo))) : 1
  return `color-mix(in srgb,${color} ${Math.round(8 + 92 * k)}%,var(--panel))`
}

/** Thang màu: số nhỏ nhất, dải màu, số lớn nhất. */
export function HeatScale({
  color,
  lo,
  hi,
  fmt,
  unit,
  below,
  above,
}: {
  color: string
  lo: number
  hi: number
  fmt: (v: number) => string
  unit?: string
  /** Có số nằm ngoài hai đầu thang. */
  below?: boolean
  above?: boolean
}) {
  return (
    <span className="hscale">
      <b>
        {below && "≤ "}
        {fmt(lo)}
      </b>
      <em
        style={{ background: `linear-gradient(90deg,${shadeOf(lo, color, lo, hi)},${shadeOf(hi, color, lo, hi)})` }}
      />
      <b>
        {above && "≥ "}
        {fmt(hi)}
      </b>
      {unit}
    </span>
  )
}

export function HeatGrid({
  rows,
  cols,
  time,
  values,
  marks,
  markName,
  color,
  lo,
  hi,
  fmt,
  unit,
  cell: H = 10,
  left = L,
  title,
  name,
  text,
  extra,
  ariaLabel,
  bare,
}: {
  rows: string[]
  cols: string[]
  /** Mỗi cột một giờ, từ lúc này (ms): trục ghi giờ và ngày thay cho cols. */
  time?: number
  /** values[hàng][cột]; null: thiếu dữ liệu. */
  values: (number | null)[][]
  /** Ô có chấm đỏ. */
  marks?: boolean[][]
  markName?: string
  color: string
  /** Hai đầu thang màu; số nằm ngoài thì tô như đầu gần nhất. */
  lo: number
  hi: number
  fmt: (v: number | null | undefined) => string
  unit?: string
  /** Chiều cao một hàng. */
  cell?: number
  /** Chỗ cho tên hàng. */
  left?: number
  title: (row: number, col: number) => string
  /** Tên của số trong ô. */
  name: string
  /** Chữ ở ô rê chuột thay cho số của ô. */
  text?: (row: number, col: number) => string
  extra?: (row: number, col: number) => { label: string; value: string }[]
  ariaLabel: string
  /** Chú giải nằm ở nơi khác (HeatScale ở đầu thẻ). */
  bare?: boolean
}) {
  const [box, w] = useWidth()
  const cell = tall(H, w)
  const [at, setAt] = useState<{ r: number; c: number; x: number; y: number } | null>(null)
  const slot = (w - left - R) / Math.max(1, cols.length)
  const h = rows.length * cell
  const height = h + (time == null ? 22 : 42) + 4
  const gap = slot > 6 ? 1 : 0.5
  const shade = (v: number) => shadeOf(v, color, lo, hi)
  // Vài trăm ô: chỉ vẽ lại khi số hay cỡ khung đổi, không theo từng lần rê chuột.
  // biome-ignore lint/correctness/useExhaustiveDependencies: shade chỉ phụ thuộc color, lo, hi
  const cells = useMemo(
    () =>
      values.map((row, r) =>
        row.map((v, c) => (
          <rect
            // biome-ignore lint/suspicious/noArrayIndexKey: mỗi vị trí là một ô
            key={`${r}-${c}`}
            x={left + c * slot + gap / 2}
            y={4 + r * cell + 0.5}
            width={Math.max(0.5, slot - gap)}
            height={cell - 1}
            rx={Math.min(2, slot / 4)}
            fill={v == null ? OFF_COLOR : shade(v)}
          />
        )),
      ),
    [values, slot, cell, left, color, lo, hi],
  )
  const dots = useMemo(
    () =>
      marks?.flatMap((row, r) =>
        row.map((m, c) =>
          m ? (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: mỗi vị trí là một ô
              key={`${r}-${c}`}
              cx={left + (c + 0.5) * slot}
              cy={4 + (r + 0.5) * cell}
              r={Math.min(3.2, slot / 2.6, cell / 2.6)}
              fill="var(--red)"
              stroke="var(--panel)"
              strokeWidth="1"
            />
          ) : null,
        ),
      ),
    [marks, slot, cell, left],
  )
  const everyRow = [1, 2, 3, 4, 6].find((k) => k * cell >= 14) ?? 6
  const everyCol = [1, 2, 3, 4, 7, 14, 28].find((k) => k * slot >= 36) ?? 28
  const all = values.flat().filter((v): v is number => v != null)
  const missing = values.some((row) => row.some((v) => v == null))

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    const c = Math.floor((((e.clientX - b.left) / b.width) * w - left) / slot)
    const r = Math.floor((((e.clientY - b.top) / b.height) * height - 4) / cell)
    setAt(c >= 0 && c < cols.length && r >= 0 && r < rows.length ? { r, c, x: e.clientX, y: e.clientY } : null)
  }
  const on = at && at.r < rows.length && at.c < cols.length ? at : null
  const v = on ? values[on.r][on.c] : null

  return (
    <>
      {!bare && (
        <div className="blg">
          <div>
            <HeatScale
              {...{ color, lo, hi, fmt, unit }}
              below={all.some((v) => v < lo)}
              above={all.some((v) => v > hi)}
            />
            {marks && (
              <span>
                <i className="dot" style={{ background: "var(--red)" }} />
                {markName}
              </span>
            )}
            {missing && (
              <span>
                <i style={{ background: OFF_COLOR }} />
                {CHART_LEGEND.gap}
              </span>
            )}
          </div>
        </div>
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
          {cells}
          {dots}
          {on && (
            <rect
              x={left + on.c * slot}
              y={4 + on.r * cell}
              width={slot}
              height={cell}
              fill="none"
              stroke="var(--ink)"
              strokeWidth="1.5"
              rx="2"
            />
          )}
          {rows.map((x, r) =>
            r % everyRow === 0 ? (
              <text key={x} x={left - 6} y={4 + (r + 0.5) * cell + 3.5} textAnchor="end">
                {x}
              </text>
            ) : null,
          )}
          {time != null && (
            <TimeAxis
              t0={time}
              t1={time + cols.length * HOUR}
              hourStep={[1, 2, 3, 6, 12].find((k) => k * slot >= 44) ?? 12}
              xAt={(t) => left + ((t - time) / HOUR) * slot}
              top={4 + h}
              h={height}
              plotTop={4}
            />
          )}
          {cols.map((x, c) =>
            time == null && (cols.length - 1 - c) % everyCol === 0 ? (
              <text key={x} x={left + (c + 0.5) * slot} y={height - 5} textAnchor="middle" className="dayl">
                {x}
              </text>
            ) : null,
          )}
        </svg>
      </div>
      {on && (
        <Tip at={on} name={title(on.r, on.c)} height={150}>
          <TipLine
            color={v == null ? undefined : shade(v)}
            label={v == null ? CHART_LEGEND.gap : name}
            value={v == null ? "--" : (text?.(on.r, on.c) ?? withUnit(fmt(v), unit ?? ""))}
          />
          {v != null && extra?.(on.r, on.c).map((x) => <TipLine key={x.label} {...x} />)}
        </Tip>
      )}
    </>
  )
}
