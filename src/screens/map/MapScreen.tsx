/** Gói A. Màn Bản đồ /map (điều hành viên): bản đồ + khung bên phải. */

import { Link, useNavigate, useSearch } from "@tanstack/react-router"
import { useMemo } from "react"
import { useAlerts, useDmas, useMapGeo, useMeters } from "@/api/queries"
import type { Dma, MapGeo, Meter } from "@/api/types"
import { DmaThumb } from "@/components/DmaThumb"
import { boundsOf, DmaLayer, MapView, MeterLayer } from "@/components/MapView"
import { AlertFlagTags, AlertStateTag, DmaStatusTag } from "@/components/Tag"
import { Empty, QueryState } from "@/components/ui"
import { f1, fDateTime } from "@/core/format"
import { DMA_STATUS, EVENT_NUMBER, METER_STATUS } from "@/core/labels"
import { AnalysisCharts, type Bounds, RangeBar, useRange } from "./charts"
import { MeterPanel } from "./MeterPanel"
import { AlertRow, MeterIcon, MeterRow, meterStatus } from "./parts"
import { SideProvider, SideTools, useSidePanel } from "./side"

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

  return (
    <div className="mapwrap hue" ref={side.wrapRef} style={side.style}>
      <div className="mapbox">
        <div className="slot">
          <MapView className="leaf" fit={fit} center={geo?.center}>
            <DmaLayer items={dmaItems} onClick={(id) => select({ dma: id })} tooltip={(id) => dmaName(id)} />
            <MeterLayer
              items={meterItems}
              onClick={(code) => select({ meter: code })}
              tooltip={(code) => meterName(code)}
            />
          </MapView>
        </div>
        {geoQ.isError && <div className="maperr">Không tải được dữ liệu</div>}
        <div className="mfoot">
          <MapLegend />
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

function MapLegend() {
  return (
    <div className="legend lg2">
      <div className="lg-row">
        <span className="lg-h">Vùng DMA</span>
        {(["leak", "normal", "insufficient"] as const).map((k) => (
          <span className="lg-r" key={k}>
            <i className="lg-sw" style={{ background: DMA_STATUS[k].color }} />
            {DMA_STATUS[k].label}
          </span>
        ))}
      </div>
      <div className="lg-row">
        <span className="lg-h">Đồng hồ tổng</span>
        {(["leak", "ok", "no_data"] as const).map((k) => (
          <span className="lg-r" key={k}>
            <MeterIcon color={METER_STATUS[k].color} size={16} />
            {METER_STATUS[k].label}
          </span>
        ))}
      </div>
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

function DmaPanel({ id, geo, onClose }: { id: string; geo: MapGeo | undefined; onClose: () => void }) {
  const nav = useNavigate()
  const dmas = useDmas()
  const d = dmas.data?.find((x) => x.dma_id === id)
  const meters = useMeters(id)
  const alerts = useAlerts({ dma_id: id, filter: "all" })
  return (
    <>
      <div className="row">
        <h2 className="sp">{d?.name ?? ""}</h2>
        <SideTools onClose={onClose} />
      </div>
      <QueryState q={dmas}>
        {() =>
          d && (
            <div className="row" style={{ gap: 6, margin: "8px 0 4px" }}>
              <DmaStatusTag status={d.map_status} />
            </div>
          )
        }
      </QueryState>

      <div className="sec" style={{ marginTop: 16 }}>
        Đồng hồ tổng
      </div>
      <div className="list mlist">
        <QueryState q={meters} empty={<Empty />}>
          {(list) =>
            list.map((m) => (
              <MeterRow
                key={m.meter_code}
                m={m}
                dmaId={id}
                dmas={dmas.data}
                onClick={() => nav({ to: "/map", search: { meter: m.meter_code } })}
              />
            ))
          }
        </QueryState>
      </div>

      <div className="sec" style={{ marginTop: 16 }}>
        Cảnh báo
      </div>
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
                      <b style={{ color: "var(--leak)" }}>
                        {a.latest_excess_m3h != null ? `+${f1(a.latest_excess_m3h)} m³/h` : "--"}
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

      {d && !meters.isPending && <DmaCharts d={d} meters={meters.data ?? []} />}
    </>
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

function DmaCharts({ d, meters }: { d: Dma; meters: Meter[] }) {
  const [r, set] = useRange(boundsOfDma(d, meters))
  return (
    <>
      <RangeBar r={r} set={set} />
      <AnalysisCharts target={{ dma_id: d.dma_id }} r={r} />
    </>
  )
}
