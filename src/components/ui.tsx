/**
 * Khối dựng chung theo lớp CSS của demo (styles/demo.css). Màn dùng các khối này, không tự viết lại.
 *
 *   <Card title="Các lần nghi rò rỉ" extra={<span className="mute small">2 lần</span>}>…</Card>
 *   <Kpis items={[{ label: "Lưu lượng vượt mức", value: "+6,4", unit: "m³/h", color: "var(--leak)" }]} />
 *   <Kv rows={[["Đội", "Đội dò rò 1"], ["Hạn", "18/12"]]} />
 *   <Tabs value={tab} onChange={setTab} items={[["ov", "Tổng quan"], ["an", "Phân tích"]]} />
 *   <FilterChips value={f} onChange={setF} items={[{ key: "open", label: "Đang mở", count: 4, color: "var(--leak)" }]} />
 *   <QueryState q={query}>{(data) => …}</QueryState>
 */

import type { UseQueryResult } from "@tanstack/react-query"
import type { CSSProperties, ReactNode } from "react"

export function Card({
  title,
  extra,
  children,
  className,
}: {
  title?: ReactNode
  extra?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <section className={`card${className ? ` ${className}` : ""}`}>
      {title != null && (
        <h3>
          {title}
          {extra != null && (
            <>
              <span className="sp" />
              {extra}
            </>
          )}
        </h3>
      )}
      {children}
    </section>
  )
}

/** Hàng số liệu (lớp .cks/.ck). value "--" thì không hiện đơn vị. */
export function Kpis({
  items,
}: {
  items: { label: string; value: ReactNode; unit?: string; color?: string; sub?: ReactNode }[]
}) {
  return (
    <div className="cks">
      {items.map((k) => (
        <div className="ck" key={k.label}>
          <small>{k.label}</small>
          <b style={k.color ? { color: `color-mix(in srgb, ${k.color} 72%, var(--ink))` } : undefined}>
            {k.value}
            {k.unit && k.value !== "--" && <i>{k.unit}</i>}
          </b>
          {k.sub != null && <span>{k.sub}</span>}
        </div>
      ))}
    </div>
  )
}

/** Danh sách nhãn – giá trị (dl.kv). */
export function Kv({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="kv">
      {rows.map(([k, v], i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: hàng cố định theo vị trí
        <Row key={i} k={k} v={v} />
      ))}
    </dl>
  )
}
const Row = ({ k, v }: { k: ReactNode; v: ReactNode }) => (
  <>
    <dt>{k}</dt>
    <dd>{v}</dd>
  </>
)

export const Empty = ({ children = "Không có" }: { children?: ReactNode }) => <div className="empty">{children}</div>

/** Dấu chấm ngăn cách trong dòng phụ. */
export const Dot = () => <i className="sdot">·</i>

/** Tab gạch chân (lớp .tabs). */
export function Tabs<K extends string>({
  value,
  onChange,
  items,
}: {
  value: K
  onChange: (k: K) => void
  items: [K, ReactNode][]
}) {
  return (
    <div className="tabs" role="tablist">
      {items.map(([k, t]) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={k === value}
          className={k === value ? "on" : ""}
          onClick={() => onChange(k)}
        >
          {t}
        </button>
      ))}
    </div>
  )
}

/** Nút chọn liền khối (lớp .seg), ví dụ 15 phút / Đêm. */
export function Seg<K extends string>({
  value,
  onChange,
  items,
}: {
  value: K
  onChange: (k: K) => void
  items: [K, ReactNode][]
}) {
  return (
    <span className="seg">
      {items.map(([k, t]) => (
        <button
          key={k}
          type="button"
          className={k === value ? "on" : ""}
          aria-pressed={k === value}
          onClick={() => onChange(k)}
        >
          {t}
        </button>
      ))}
    </span>
  )
}

/** Tab dạng viên có số (lớp .adseg, màn Quản trị). */
export function PillTabs<K extends string>({
  value,
  onChange,
  items,
}: {
  value: K
  onChange: (k: K) => void
  items: { key: K; label: ReactNode; count?: number }[]
}) {
  return (
    <div className="adseg" role="tablist">
      {items.map((x) => (
        <button
          key={x.key}
          type="button"
          role="tab"
          aria-selected={x.key === value}
          className={x.key === value ? "on" : ""}
          onClick={() => onChange(x.key)}
        >
          {x.label}
          {x.count != null && <b>{x.count}</b>}
        </button>
      ))}
    </div>
  )
}

/** Ô lọc có chấm màu và số (lớp .mfs/.mf). Bấm lại ô đang chọn thì bỏ chọn (null). */
export function FilterChips<K extends string>({
  value,
  onChange,
  items,
  single,
}: {
  value: K | null
  onChange: (k: K | null) => void
  items: { key: K; label: string; count: number; color: string }[]
  /** Một cột (như danh sách cảnh báo). */
  single?: boolean
}) {
  return (
    <div className={`mfs${single ? " afs" : ""}`}>
      {items.map((x) => (
        <button
          key={x.key}
          type="button"
          className={`mf${value === x.key ? " on" : ""}`}
          style={{ "--c": x.color } as CSSProperties}
          aria-pressed={value === x.key}
          onClick={() => onChange(value === x.key ? null : x.key)}
        >
          <i />
          <span>{x.label}</span>
          <b>{x.count}</b>
        </button>
      ))}
    </div>
  )
}

/** Vòng tròn chia phần (ringSvg của demo). */
export function Ring({
  parts,
  total,
  label,
  selected,
}: {
  parts: { key: string; value: number; color: string }[]
  total: number
  label: string
  selected?: string | null
}) {
  const R = 34
  const C = 2 * Math.PI * R
  let off = 0
  return (
    <svg viewBox="0 0 88 88" className="ring" role="img" aria-label={`${total} ${label}`}>
      <circle r={R} cx="44" cy="44" fill="none" stroke="var(--line)" strokeWidth="9" />
      <g transform="rotate(-90 44 44)">
        {parts.map((p) => {
          const l = total ? (p.value / total) * C : 0
          const el = l ? (
            <circle
              key={p.key}
              r={R}
              cx="44"
              cy="44"
              fill="none"
              stroke={p.color}
              strokeWidth={selected === p.key ? 12 : 9}
              strokeDasharray={`${Math.max(l - 1.5, 0).toFixed(1)} ${C.toFixed(1)}`}
              strokeDashoffset={(-off).toFixed(1)}
              opacity={selected && selected !== p.key ? 0.3 : 1}
            />
          ) : null
          off += l
          return el
        })}
      </g>
      <text x="44" y="42" textAnchor="middle" className="rn">
        {total}
      </text>
      <text x="44" y="57" textAnchor="middle" className="rl">
        {label}
      </text>
    </svg>
  )
}

/** Đường nhỏ trong dòng danh sách (spk của demo). */
export function Sparkline({ values, color }: { values: (number | null)[]; color: string }) {
  const a = values.filter((x): x is number => x != null)
  if (a.length < 2) return <svg className="spk" aria-hidden="true" />
  const W = 72
  const H = 24
  const lo = Math.min(...a)
  const r = Math.max(...a) - lo || 1
  const p = a
    .map((x, i) => `${((i / (a.length - 1)) * W).toFixed(1)},${(H - 2 - ((x - lo) / r) * (H - 4)).toFixed(1)}`)
    .join(" ")
  return (
    <svg className="spk" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={`0,${H} ${p} ${W},${H}`} fill={color} fillOpacity=".14" stroke="none" />
      <polyline points={p} fill="none" stroke={color} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

const AVC = ["#2f80c4", "#2a9d6f", "#c4572f", "#7a5cc4", "#b08a1e", "#2a9d9d", "#c43f6f"]

/** Ảnh đại diện chữ cái (lớp .av). */
export function Avatar({ name }: { name: string }) {
  const w = name.trim().split(/\s+/)
  const c = AVC[[...name].reduce((p, x) => p + x.charCodeAt(0), 0) % AVC.length]
  return (
    <span className="av" style={{ "--c": c } as CSSProperties} aria-hidden="true">
      {(w[w.length - 1] || "?")[0]}
    </span>
  )
}

/** Chú giải biểu đồ (lgd của demo). kind: line (mặc định), dot, band, dash. */
export function Legend({
  items,
}: {
  items: { color: string; label: string; kind?: "line" | "dot" | "band" | "dash" }[]
}) {
  return (
    <div className="lg" style={{ marginTop: 6 }}>
      {items.map((x) => {
        const st: CSSProperties =
          x.kind === "dot"
            ? { background: x.color, borderRadius: "50%" }
            : x.kind === "band"
              ? { background: x.color, opacity: 0.35, width: 14 }
              : x.kind === "dash"
                ? { width: 14, height: 0, borderTop: `2px dashed ${x.color}`, background: "none", verticalAlign: 3 }
                : { background: x.color, width: 14, height: 3, verticalAlign: 3 }
        return (
          <span key={x.label}>
            <i style={st} />
            {x.label}
          </span>
        )
      })}
    </div>
  )
}

/** Ô nhập có nhãn (label.f). */
export function Field({ label, children, style }: { label: string; children: ReactNode; style?: CSSProperties }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: ô nhập nằm trong children
    <label className="f" style={style}>
      {label}
      {children}
    </label>
  )
}

/** Biểu tượng xoay ở giữa một khối đang tải. */
export const Loading = ({ height }: { height?: number }) => (
  <div className="loading" role="status" aria-label="Đang tải" style={{ height }}>
    <i className="spin" />
  </div>
)

/** Đang tải / lỗi tải của một khối. Lỗi tải hiện tại khối, không qua toast. */
export function QueryState<T>({
  q,
  children,
  empty,
  height,
}: {
  q: Pick<UseQueryResult<T>, "data" | "isPending" | "isError">
  children: (data: T) => ReactNode
  empty?: ReactNode
  /** Chiều cao giữ sẵn lúc đang tải, để khung không nhảy. */
  height?: number
}) {
  if (q.isPending) return <Loading height={height} />
  if (q.isError || q.data === undefined) return <div className="empty">Không tải được dữ liệu</div>
  if (empty && Array.isArray(q.data) && q.data.length === 0) return <>{empty}</>
  return <>{children(q.data)}</>
}
