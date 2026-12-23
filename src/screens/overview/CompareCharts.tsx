/**
 * Hai biểu đồ cùng trục thời gian: lưu lượng các DMA; áp lực (hoặc lưu lượng) các đồng hồ tổng. Hai cách xem:
 * - Bảng màu (HeatCard): mọi DMA, đồng hồ, mỗi cái một hàng. Mặc định khi có nhiều hơn MAX cái.
 * - Đường: đọc đúng số, so vài cái với nhau. Mặc định khi không quá MAX cái.
 * Mỗi biểu đồ tối đa MAX đường, chỉ tải số đo của những cái đang chọn. Không quá MAX cái thì hiện đủ, bấm tên để ẩn, hiện;
 * nhiều hơn thì chọn trong danh sách. Trỏ, phóng to ở biểu đồ này thì biểu đồ kia theo.
 */

import { useNavigate, useSearch } from "@tanstack/react-router"
import { type CSSProperties, type ReactNode, useMemo, useState } from "react"
import { useDmaNights, useDmas, useMeters, useNetworkSeries } from "@/api/queries"
import type { Dma, DmaNight, Meter, NetworkSeries, Series } from "@/api/types"
import { Icon } from "@/components/Icon"
import { type ChartRange, SeriesChart } from "@/components/SeriesChart"
import { DmaStatusTag } from "@/components/Tag"
import { Card, Empty, QueryState, Seg } from "@/components/ui"
import { CHART_LEGEND, NETWORK, RANGE_LABEL } from "@/core/labels"
import { OVERVIEW_VIEWS, type OverviewSearch, RANGE_PRESETS } from "@/core/search"
import { HeatCard } from "./HeatCard"
import { MultiPick, type PickOption } from "./MultiPick"
import { byName, rankDmas } from "./rank"

const MIN15 = 15 * 60e3
/** Nhiều đường hơn thì rối; cũng là số màu phân biệt được. */
const MAX = 6

/** Trỏ ở biểu đồ này thì biểu đồ kia theo. */
export interface Linked {
  syncTs: string | null
  onHoverTs: (ts: string | null) => void
}

/** Mỗi chỗ một màu; bỏ một đường thì các đường khác giữ nguyên màu. */
type Slots = (string | null)[]

const readSlots = (s: string, ids: Set<string>): Slots => {
  const seen = new Set<string>()
  const out = s.split(",").map((x) => {
    if (!ids.has(x) || seen.has(x)) return null
    seen.add(x)
    return x
  })
  return Array.from({ length: MAX }, (_, i) => out[i] ?? null)
}

/** Chuỗi không có đường số đo: chỉ cho trục thời gian và đơn vị. */
function axisOf(d: NetworkSeries, quantity: Series["quantity"]): Series {
  const from = Date.parse(d.from ?? "")
  const n = d.from && d.to ? Math.round((Date.parse(d.to) - from) / MIN15) : 0
  return {
    meter_code: null,
    dma_id: null,
    grain: "15m",
    quantity,
    source: "readings",
    unit: quantity === "flow" ? "m³/h" : "m",
    fixed_lower: null,
    fixed_upper: null,
    op_log_spans: [],
    points: Array.from({ length: n }, (_, i) => ({
      ts: new Date(from + i * MIN15).toISOString(),
      value: null,
      normal: null,
      lower: null,
      upper: null,
      ref_normal: null,
      is_anomaly: false,
      event_code: null,
      enough_data: false,
    })),
  }
}

const feeds = (m: Meter) => m.links.filter((l) => !l.valid_to && l.sign > 0).map((l) => l.dma_id)

/** Đồng hồ xếp theo thứ tự các DMA mà nó đang cấp vào, để màu hai biểu đồ khớp nhau. */
function metersBy(dmaIds: string[], meters: Meter[]): Meter[] {
  const at = (m: Meter) =>
    Math.min(
      ...feeds(m)
        .map((id) => dmaIds.indexOf(id))
        .filter((i) => i >= 0),
      dmaIds.length,
    )
  return [...meters].sort((a, b) => at(a) - at(b) || byName(a, b))
}

export function CompareCharts() {
  const dmas = useDmas()
  const meters = useMeters()
  const nights = useDmaNights()
  if (nights.isPending) return null
  return (
    <QueryState q={dmas}>
      {(d) => (
        <QueryState q={meters}>{(m) => <Charts dmas={d} meters={m} nights={nights.data?.dmas ?? []} />}</QueryState>
      )}
    </QueryState>
  )
}

function Charts({ dmas, meters, nights }: { dmas: Dma[]; meters: Meter[]; nights: DmaNight[] }) {
  const s = useSearch({ from: "/_app/overview" })
  const nav = useNavigate()
  const set = (x: Partial<OverviewSearch>) => nav({ to: "/overview", search: { ...s, ...x }, replace: true })
  const r = s.r ?? "7"
  const measure = s.q ?? "pressure"
  const v = s.v ?? (dmas.length > MAX || meters.length > MAX ? "heat" : "line")
  const [hover, setHover] = useState<string | null>(null)
  const linked: Linked = { syncTs: hover, onHoverTs: setHover }

  const dmaRows = useMemo<PickOption[]>(
    () =>
      [...dmas].sort(byName).map((d) => ({ id: d.dma_id, name: d.name, note: <DmaStatusTag status={d.map_status} /> })),
    [dmas],
  )
  const meterRows = useMemo<PickOption[]>(() => {
    const few = meters.length <= MAX
    const list = few
      ? metersBy(
          dmaRows.map((d) => d.id),
          meters,
        )
      : [...meters].sort(byName)
    return list.map((m) => {
      const of = [...new Set(m.links.filter((l) => !l.valid_to).map((l) => l.dma_name))].join(", ")
      return { id: m.meter_code, name: m.name, find: `${m.meter_code} ${of}`, note: <small>{of}</small> }
    })
  }, [meters, dmaRows])
  // DMA cần xem trước nhất và đồng hồ cấp vào chúng lên đầu. Tính một lần để hàng, đường không tự đổi chỗ khi đang xem.
  const [order] = useState(() => {
    const top = rankDmas(dmas, nights).map((d) => d.dma_id)
    return { d: top, m: metersBy(top, meters).map((m) => m.meter_code) }
  })
  const measures = (
    <Seg
      value={measure}
      onChange={(k) => set({ q: k === "flow" ? k : undefined })}
      items={[
        ["pressure", NETWORK.measure.pressure],
        ["flow", NETWORK.measure.flow],
      ]}
    />
  )
  return (
    <>
      <div className="ovbar">
        <Seg value={r} onChange={(k) => set({ r: k })} items={RANGE_PRESETS.map((k) => [k, RANGE_LABEL[k]])} />
        <Seg value={v} onChange={(k) => set({ v: k })} items={OVERVIEW_VIEWS.map((k) => [k, NETWORK.view[k]])} />
      </div>
      <div className="ovcmp">
        {v === "heat" ? (
          <>
            <HeatCard title={NETWORK.dmaFlow} of="dma_flow" days={r} order={order.d} dmas={dmas} {...linked} />
            <HeatCard
              title={NETWORK.meter[measure]}
              extra={measures}
              of={measure === "flow" ? "meter_flow" : "meter_pressure"}
              days={r}
              order={order.m}
              {...linked}
            />
          </>
        ) : (
          <Lines measures={measures} dmaRows={dmaRows} meterRows={meterRows} first={order} {...linked} />
        )}
      </div>
    </>
  )
}

function Lines({
  measures,
  dmaRows,
  meterRows,
  first,
  ...linked
}: {
  measures: ReactNode
  dmaRows: PickOption[]
  meterRows: PickOption[]
  first: { d: string[]; m: string[] }
} & Linked) {
  const s = useSearch({ from: "/_app/overview" })
  const nav = useNavigate()
  const set = (x: Partial<OverviewSearch>) => nav({ to: "/overview", search: { ...s, ...x }, replace: true })
  const days = s.r ?? "7"
  const measure = s.q ?? "pressure"
  const dp = usePick(dmaRows, first.d.slice(0, MAX), s.d, (d) => set({ d }))
  const mp = usePick(meterRows, first.m.slice(0, MAX), s.m, (m) => set({ m }))
  const dq = useNetworkSeries(days, "dma_id", dp.chosen)
  const mq = useNetworkSeries(days, "meter_code", mp.chosen)
  const [view, setView] = useState<ChartRange>(null)
  const same = { ...linked, view, onView: setView }
  return (
    <>
      <Compare
        title={NETWORK.dmaFlow}
        label={NETWORK.pickDma}
        pick={dp}
        q={dq}
        quantity="flow"
        valuesOf={(d, id) => d.dmas.find((x) => x.dma_id === id)?.flow}
        {...same}
      />
      <Compare
        title={NETWORK.meter[measure]}
        extra={measures}
        label={NETWORK.pickMeter}
        pick={mp}
        q={mq}
        quantity={measure}
        valuesOf={(d, id) => d.meters.find((x) => x.meter_code === id)?.[measure]}
        {...same}
      />
    </>
  )
}

/** Các đường đang chọn của một biểu đồ, lưu trên đường dẫn để quay lại vẫn còn. */
function usePick(rows: PickOption[], first: string[], value: string | undefined, onChange: (v: string) => void) {
  const few = rows.length <= MAX
  const slots: Slots = value == null ? first : readSlots(value, new Set(rows.map((x) => x.id)))
  const chosen = slots.filter((x) => x != null)
  const color = (i: number) => `var(--s${i + 1})`
  return {
    rows,
    few,
    chosen,
    chips: few
      ? rows.map((x, i) => ({ id: x.id, name: x.name, color: color(i), on: chosen.includes(x.id) }))
      : slots.flatMap((id, i) => {
          const x = rows.find((o) => o.id === id)
          return x ? [{ id: x.id, name: x.name, color: color(i), on: true }] : []
        }),
    toggle: (id: string) => {
      const next = Array.from({ length: MAX }, (_, i) => slots[i] ?? null)
      const at = next.includes(id) ? next.indexOf(id) : next.indexOf(null)
      if (at < 0) return
      next[at] = next[at] === id ? null : id
      onChange(next.join())
    },
  }
}

function Compare({
  title,
  extra,
  label,
  pick,
  q,
  quantity,
  valuesOf,
  ...linked
}: {
  title: string
  extra?: ReactNode
  label: string
  pick: ReturnType<typeof usePick>
  q: ReturnType<typeof useNetworkSeries>
  quantity: Series["quantity"]
  valuesOf: (d: NetworkSeries, id: string) => (number | null)[] | undefined
  syncTs: string | null
  onHoverTs: (ts: string | null) => void
  view: ChartRange
  onView: (v: ChartRange) => void
}) {
  const data = q.data
  const axis = useMemo(() => data && axisOf(data, quantity), [data, quantity])
  const values = (id: string) => data && valuesOf(data, id)
  return (
    <Card title={title} extra={extra} className={`cmp${q.isPlaceholderData ? " busy" : ""}`}>
      {pick.rows.length ? (
        <>
          <div className="cmpk">
            {!pick.few && (
              <MultiPick label={label} options={pick.rows} chosen={pick.chosen} max={MAX} onToggle={pick.toggle} />
            )}
            {pick.chips.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={c.on}
                title={c.name}
                style={{ "--c": c.color } as CSSProperties}
                onClick={() => pick.toggle(c.id)}
              >
                <i />
                <span>{c.name}</span>
                {c.on && values(c.id)?.every((v) => v == null) && <small>{CHART_LEGEND.gap}</small>}
                {!pick.few && <Icon name="close" size={12} strokeWidth={2} />}
              </button>
            ))}
          </div>
          <QueryState q={q} height={230}>
            {() =>
              axis && (
                <SeriesChart
                  compare
                  series={axis}
                  extraLines={pick.chips.flatMap((c) => {
                    const v = c.on && values(c.id)
                    return v ? [{ id: c.id, name: c.name, color: c.color, values: v }] : []
                  })}
                  height={230}
                  ariaLabel={title}
                  {...linked}
                />
              )
            }
          </QueryState>
        </>
      ) : (
        <Empty />
      )}
    </Card>
  )
}
