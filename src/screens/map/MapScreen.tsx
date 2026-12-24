/** Gói A. Màn Bản đồ /map (điều hành viên): bản đồ + khung bên phải. */

import { Link, useNavigate, useSearch } from "@tanstack/react-router"
import { type ReactNode, useMemo, useState } from "react"
import { useAlerts, useDmas, useMapGeo, useMeters } from "@/api/queries"
import type { Dma, MapGeo, Meter } from "@/api/types"
import { DmaThumb } from "@/components/DmaThumb"
import { Icon, IconButton } from "@/components/Icon"
import { boundsOf, DmaLayer, MapView, MeterLayer } from "@/components/MapView"
import { AlertFlagTags, AlertStateTag, DmaStatusTag } from "@/components/Tag"
import { Empty, Loading, QueryState } from "@/components/ui"
import { fDateTime, fSigned } from "@/core/format"
import { DMA_STATUS, EVENT_NUMBER, METER_STATUS } from "@/core/labels"
import { BalanceCard } from "./BalanceCard"
import { type Bounds, FlowCharts, type Range, RangeBar, useRange } from "./charts"
import { OverCard } from "./DayCharts"
import { MetersDays, MetersKpis } from "./MeterDays"
import { MeterPanel } from "./MeterPanel"
import { useDayPick } from "./PeriodCard"
import { PressureLinesCard } from "./PressureLinesCard"
import { AlertRow, inOrder, MeterColumns, MeterIcon, meterColors, meterStatus } from "./parts"
import { DMA_TABS, PanelTabs, SideProvider, SideTools, usePanelTab, useSidePanel } from "./side"

export function MapScreen() {
  const { dma, meter } = useSearch({ from: "/_app/map" })
  const nav = useNavigate()
  const geoQ = useMapGeo()
  const geo = geoQ.data
  const dmasQ = useDmas()
  const dmas = dmasQ.data
  const meters = useMeters().data

  const select = (s: { dma?: string; meter?: string }) => nav({ to: "/map", search: s })

  const dmaItems = useMemo(
    () =>
      (geo?.dmas ?? []).map((g) => {
        const d = dmas?.find((x) => x.dma_id === g.dma_id)
        return {
          dma_id: g.dma_id,
          geometry: g.geometry,
          color: DMA_STATUS[d?.map_status ?? "normal"].color,
          selected: g.dma_id === dma,
        }
      }),
    [geo, dmas, dma],
  )
  const meterItems = useMemo(
    () =>
      (geo?.meters ?? []).map((g) => {
        const m = meters?.find((x) => x.meter_code === g.meter_code)
        return { ...g, color: METER_STATUS[meterStatus(m, dmas)].color, selected: g.meter_code === meter }
      }),
    [geo, meters, dmas, meter],
  )

  const fit = useMemo(() => {
    if (!geo) return null
    if (!dma && !meter && geo.bbox) return geo.bbox
    let id = dma
    if (meter) id = meters?.find((m) => m.meter_code === meter)?.links.find((l) => !l.valid_to)?.dma_id ?? dma
    const one = id ? geo.dmas.filter((d) => d.dma_id === id) : []
    return one.length
      ? boundsOf(one.map((d) => d.geometry))
      : boundsOf(
          geo.dmas.map((d) => d.geometry),
          geo.meters.map((m) => [m.lat, m.lon]),
        )
  }, [geo, dma, meter, meters])

  const meterName = (code: string) => meters?.find((m) => m.meter_code === code)?.name ?? code
  const dmaName = (id: string) => dmas?.find((d) => d.dma_id === id)?.name ?? ""

  const side = useSidePanel()
  const [show, setShow] = useState({ dma: true, meter: true })

  return (
    <div className="mapwrap hue" ref={side.wrapRef} style={side.style}>
      <div className="mapbox">
        <div className="slot">
          <MapView className="leaf" fit={fit} center={geo?.center}>
            <DmaLayer
              items={dmaItems}
              visible={show.dma}
              onClick={(id) => select({ dma: id })}
              tooltip={(id) => dmaName(id)}
            />
            <MeterLayer
              items={meterItems}
              visible={show.meter}
              onClick={(code) => select({ meter: code })}
              tooltip={(code) => meterName(code)}
            />
          </MapView>
        </div>
        {geoQ.isError && <div className="maperr">Không tải được dữ liệu</div>}
        <div className="mfoot">
          <MapLegend show={show} onShow={setShow} />
        </div>
        <div className="side-drag" onPointerDown={side.onDragStart} />
      </div>
      <SideProvider value={side.ctx}>
        <aside className={`side${meter || dma ? " sidem" : ""}`}>
          {meter ? (
            <MeterPanel key={meter} code={meter} onClose={() => select({})} />
          ) : dma ? (
            <DmaPanel key={dma} id={dma} geo={geo} onClose={() => select({})} />
          ) : (
            <DmaList q={dmasQ} geo={geo} onPick={(id) => select({ dma: id })} />
          )}
        </aside>
      </SideProvider>
    </div>
  )
}

type Show = { dma: boolean; meter: boolean }
const LEGEND_KEY = "ld-legend"

/** Chú giải ở góc dưới bên trái bản đồ: bật tắt lớp ở đầu mỗi dòng; thu gọn thì nhớ cho lần sau. */
function MapLegend({ show, onShow }: { show: Show; onShow: (s: Show) => void }) {
  const [open, setOpen] = useState(() => localStorage.getItem(LEGEND_KEY) !== "0")
  const toggle = () => {
    localStorage.setItem(LEGEND_KEY, open ? "0" : "1")
    setOpen(!open)
  }
  if (!open)
    return (
      <button type="button" className="legend lg-min" aria-expanded={false} onClick={toggle}>
        Chú giải
        <Icon name="chevDown" size={14} />
      </button>
    )
  return (
    <div className="legend lg2">
      <div className="lg-rows">
        <LegendRow name="Vùng DMA" on={show.dma} onToggle={() => onShow({ ...show, dma: !show.dma })}>
          {(["leak", "normal", "insufficient"] as const).map((k) => (
            <span className="lg-r" key={k}>
              <i className="lg-sw" style={{ background: DMA_STATUS[k].color }} />
              {DMA_STATUS[k].label}
            </span>
          ))}
        </LegendRow>
        <LegendRow name="Đồng hồ tổng" on={show.meter} onToggle={() => onShow({ ...show, meter: !show.meter })}>
          {(["leak", "ok", "no_data"] as const).map((k) => (
            <span className="lg-r" key={k}>
              <MeterIcon color={METER_STATUS[k].color} size={16} />
              {METER_STATUS[k].label}
            </span>
          ))}
        </LegendRow>
      </div>
      <IconButton icon="chevDown" label="Thu gọn" size={14} className="lg-fold" aria-expanded onClick={toggle} />
    </div>
  )
}

function LegendRow({
  name,
  on,
  onToggle,
  children,
}: {
  name: string
  on: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <div className={`lg-row${on ? "" : " off"}`}>
      <button type="button" className="lg-t" role="switch" aria-checked={on} aria-label={name} onClick={onToggle}>
        <i className="lg-tg" />
        {name}
      </button>
      {children}
    </div>
  )
}

/** Khi chưa chọn gì: danh sách DMA. */
function DmaList({
  q,
  geo,
  onPick,
}: {
  q: ReturnType<typeof useDmas>
  geo: MapGeo | undefined
  onPick: (id: string) => void
}) {
  return (
    <>
      <h2>Vùng DMA</h2>
      <div className="list" style={{ marginTop: 12 }}>
        <QueryState q={q} empty={<Empty />}>
          {(list) =>
            list.map((d) => (
              <button
                type="button"
                key={d.dma_id}
                className="li"
                style={{ width: "100%", textAlign: "left" }}
                onClick={() => onPick(d.dma_id)}
              >
                <DmaThumb
                  geometry={geo?.dmas.find((g) => g.dma_id === d.dma_id)?.geometry}
                  color={DMA_STATUS[d.map_status].color}
                />
                <span className="t">
                  <b>{d.name}</b>
                  <small>{d.meter_count} đồng hồ tổng</small>
                </span>
                <DmaStatusTag status={d.map_status} />
              </button>
            ))
          }
        </QueryState>
      </div>
    </>
  )
}

/** Khung DMA (?dma=…). Đồng hồ: các đồng hồ tổng, nước vào ra, áp lực từng đồng hồ. Phân tích lưu lượng: các biểu đồ của vùng. Cảnh báo: cảnh báo của vùng. */
function DmaPanel({ id, geo, onClose }: { id: string; geo: MapGeo | undefined; onClose: () => void }) {
  const dmas = useDmas()
  const d = dmas.data?.find((x) => x.dma_id === id)
  const tab = usePanelTab(DMA_TABS)
  return (
    <>
      <div className="row">
        <h2 className="sp">{d?.name ?? ""}</h2>
        <SideTools onClose={onClose} />
      </div>
      <QueryState q={dmas}>
        {(list) =>
          d && (
            <>
              <div className="row" style={{ margin: "8px 0" }}>
                <DmaStatusTag status={d.map_status} />
              </div>
              <PanelTabs tabs={DMA_TABS} />
              {tab === "info" && <DmaMeters d={d} dmas={list} />}
              {tab === "flow" && <DmaFlow d={d} />}
              {tab === "alerts" && (
                <>
                  <DmaAlerts id={id} geo={geo} />
                  <DmaRange d={d}>{(r) => <OverCard dmaId={id} r={r} />}</DmaRange>
                </>
              )}
            </>
          )
        }
      </QueryState>
    </>
  )
}

function DmaMeters({ d, dmas }: { d: Dma; dmas: Dma[] }) {
  const id = d.dma_id
  const nav = useNavigate()
  const { r, from, to } = useSearch({ from: "/_app/map" })
  const meters = useMeters(id)
  const list = useMemo(() => inOrder(meters.data ?? [], id), [meters.data, id])
  const colors = useMemo(() => meterColors(list), [list])
  return (
    <>
      <QueryState q={meters} empty={<Empty />}>
        {(list) => (
          <MeterColumns
            meters={list}
            dmaId={id}
            dmas={dmas}
            onPick={(m) => nav({ to: "/map", search: { meter: m.meter_code } })}
            onPressure={(m) => nav({ to: "/map", search: { meter: m.meter_code, r, from, to, tab: "pressure" } })}
          />
        )}
      </QueryState>
      <DmaRange d={d}>
        {(r) => (
          <div className="cgrid">
            <MetersKpis meters={list} r={r} />
            <BalanceCard dmaId={id} r={r} colors={colors} />
            <PressureLinesCard meters={list} r={r} colors={colors} />
            <MetersDays meters={list} r={r} colors={colors} />
          </div>
        )}
      </DmaRange>
    </>
  )
}

function DmaAlerts({ id, geo }: { id: string; geo: MapGeo | undefined }) {
  const alerts = useAlerts({ dma_id: id, filter: "all" })
  return (
    <QueryState q={alerts} empty={<Empty />}>
      {(list) => {
        const open = list.filter((a) => a.state !== "closed")
        const past = list.filter((a) => a.state === "closed")
        return (
          <>
            {open.map((a) => (
              <Link
                key={a.alert_id}
                to="/alerts"
                search={{ id: a.alert_id }}
                className="zcase"
                style={{ "--c": "var(--leak)", color: "inherit", textDecoration: "none" } as React.CSSProperties}
              >
                <div className="row">
                  <b className="sp">{a.alert_no}</b>
                </div>
                <div className="zc2">
                  <span>
                    <small>Thời điểm cảnh báo</small>
                    <b>{fDateTime(a.alerted_at)}</b>
                  </span>
                  <span>
                    <small>Bắt đầu nghi rò rỉ</small>
                    <b>{fDateTime(a.leak_started_at)}</b>
                  </span>
                  <span>
                    <small>{EVENT_NUMBER.excess}</small>
                    <b style={{ color: "var(--leak-t)" }}>
                      {a.latest_excess_m3h != null ? `${fSigned(a.latest_excess_m3h)} m³/h` : "--"}
                    </b>
                  </span>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <AlertStateTag state={a.state} />
                  <AlertFlagTags flags={a.flags} />
                  <span className="sp" />
                  <span className="lnk">Mở cảnh báo ›</span>
                </div>
              </Link>
            ))}
            {past.length > 0 && (
              <div className="list" style={{ marginTop: open.length ? 10 : 0 }}>
                {past.map((a) => (
                  <AlertRow key={a.alert_id} a={a} geo={geo} />
                ))}
              </div>
            )}
          </>
        )
      }}
    </QueryState>
  )
}

/** Mốc xem của vùng: số đo đầu và cuối của các đồng hồ trong vùng; chưa có thì theo lần phân tích cuối. */
function boundsOfDma(d: Dma, meters: Meter[]): Bounds {
  const times = (xs: (string | null)[]) =>
    xs.filter((x): x is string => !!x).sort((a, b) => Date.parse(a) - Date.parse(b))
  return {
    first: times(meters.map((m) => m.first_reading_at))[0] ?? null,
    last: times([d.analysed_until, ...meters.map((m) => m.last_reading_at)]).at(-1) ?? null,
  }
}

/** Thanh chọn khoảng xem của vùng và các biểu đồ theo khoảng đó. */
function DmaRange({ d, children }: { d: Dma; children: (r: Range) => ReactNode }) {
  const meters = useMeters(d.dma_id)
  // Chờ mốc số đo của các đồng hồ rồi mới tính khoảng xem, để biểu đồ không tải hai lần.
  return meters.isPending ? (
    <Loading height={210} />
  ) : (
    <DmaRangeBody bounds={boundsOfDma(d, meters.data ?? [])}>{children}</DmaRangeBody>
  )
}

function DmaRangeBody({ bounds, children }: { bounds: Bounds; children: (r: Range) => ReactNode }) {
  const [r, set] = useRange(bounds)
  return (
    <>
      <RangeBar r={r} set={set} />
      {children(r)}
    </>
  )
}

const DmaFlow = ({ d }: { d: Dma }) => <DmaRange d={d}>{(r) => <DmaFlowCharts id={d.dma_id} r={r} />}</DmaRange>

function DmaFlowCharts({ id, r }: { id: string; r: Range }) {
  const dayPick = useDayPick(r)
  return <FlowCharts target={{ dma_id: id }} r={r} dayPick={dayPick} />
}
