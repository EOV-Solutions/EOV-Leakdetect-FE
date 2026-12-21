/** Gói A. Màn Bản đồ /map (điều hành viên): bản đồ + khung bên phải. */

import { Link, useNavigate, useSearch } from "@tanstack/react-router"
import { useMemo, useState } from "react"
import { useAlerts, useDmas, useMapGeo, useMeter, useMeters, useSeries } from "@/api/queries"
import type { Dma, MapGeo, Meter } from "@/api/types"
import { DmaThumb } from "@/components/DmaThumb"
import { IconButton } from "@/components/Icon"
import { boundsOf, DmaLayer, LeafletMap, MeterLayer } from "@/components/LeafletMap"
import { SeriesChart, SeriesLegend } from "@/components/SeriesChart"
import { AlertFlagTags, AlertStateTag, DmaStatusTag, MeterSendingTag } from "@/components/Tag"
import { Kpis, QueryState, Seg, Tabs } from "@/components/ui"
import { daysAgo, f1, fDateTime, fTime } from "@/core/format"
import { CHART_LEGEND, DMA_STATUS, INSUFFICIENT_REASON, METER_SENDING, signLabel } from "@/core/labels"
import { AlertRow, MeterRow } from "./parts"

/** Mốc "bây giờ" của biểu đồ: theo dữ liệu (phân tích hoặc số đo mới nhất), không theo giờ máy. */
function useNowIso() {
  const d = useDmas().data
  const m = useMeters().data
  return useMemo(() => {
    const t = [...(d ?? []).map((x) => x.analysed_until), ...(m ?? []).map((x) => x.last_reading_at)].filter(
      (x): x is string => !!x,
    )
    return t.length ? t.reduce((a, b) => (new Date(a) > new Date(b) ? a : b)) : null
  }, [d, m])
}

const range = (now: string | null, days: number) =>
  now ? { from: daysAgo(days, new Date(now).getTime()), to: now } : null

export function MapScreen() {
  const { dma, meter } = useSearch({ from: "/_app/map" })
  const nav = useNavigate()
  const geo = useMapGeo().data
  const dmas = useDmas().data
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
        return {
          ...g,
          color: METER_SENDING[m?.sending ?? "ok"].color,
          ring: m?.has_recent_anomaly ? "var(--leak)" : undefined,
          selected: g.meter_code === meter,
        }
      }),
    [geo, meters, meter],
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

  return (
    <div className="mapwrap hue">
      <div className="mapbox">
        <div className="slot">
          <LeafletMap className="leaf" fit={fit} center={geo?.center}>
            <DmaLayer items={dmaItems} onClick={(id) => select({ dma: id })} tooltip={(id) => dmaName(id)} />
            <MeterLayer
              items={meterItems}
              onClick={(code) => select({ meter: code })}
              tooltip={(code) => meterName(code)}
            />
          </LeafletMap>
        </div>
        <div className="mfoot">
          <MapLegend />
        </div>
      </div>
      <aside className="side">
        {meter ? (
          <MeterPanel code={meter} onClose={() => select({})} />
        ) : dma ? (
          <DmaPanel id={dma} geo={geo} onClose={() => select({})} />
        ) : (
          <DmaList dmas={dmas} geo={geo} onPick={(id) => select({ dma: id })} />
        )}
      </aside>
    </div>
  )
}

function MapLegend() {
  const dot = (c: string, ring?: string) => (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      {ring && <circle cx="12" cy="12" r="11" fill="none" stroke={ring} strokeWidth="2" />}
      <circle cx="12" cy="12" r={ring ? 8.5 : 10} fill={c} stroke="#fff" strokeWidth="2" />
    </svg>
  )
  return (
    <div className="legend">
      <div className="lg-k">
        {(["leak", "normal", "insufficient"] as const).map((k) => (
          <span className="lg-r" key={k}>
            <i style={{ width: 14, height: 14, borderRadius: 4, background: DMA_STATUS[k].color, opacity: 0.55 }} />
            {DMA_STATUS[k].label}
          </span>
        ))}
        {(["ok", "no_data"] as const).map((k) => (
          <span className="lg-r" key={k}>
            {dot(METER_SENDING[k].color)}
            {METER_SENDING[k].label}
          </span>
        ))}
        <span className="lg-r">
          {dot("var(--ok)", "var(--leak)")}
          {CHART_LEGEND.anomaly}
        </span>
      </div>
    </div>
  )
}

/** Khi chưa chọn gì: danh sách DMA. */
function DmaList({
  dmas,
  geo,
  onPick,
}: {
  dmas: Dma[] | undefined
  geo: MapGeo | undefined
  onPick: (id: string) => void
}) {
  return (
    <>
      <h2>Vùng DMA</h2>
      <div className="list" style={{ marginTop: 12 }}>
        <QueryState q={{ data: dmas, isPending: !dmas, isError: false }}>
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
                  <small>{d.meter_count} đồng hồ</small>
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
  const now = useNowIso()
  const r = range(now, 60)
  const night = useSeries(r ? { dma_id: id, grain: "night", ...r } : null)

  return (
    <>
      <div className="row">
        <h2 className="sp">{d?.name ?? ""}</h2>
        <IconButton icon="close" label="Đóng" onClick={onClose} />
      </div>
      <QueryState q={dmas}>
        {() =>
          d && (
            <>
              <div className="row" style={{ gap: 6, margin: "8px 0 4px" }}>
                <DmaStatusTag status={d.map_status} />
                {d.insufficient_reason && (
                  <span className="mute small">{INSUFFICIENT_REASON[d.insufficient_reason]}</span>
                )}
              </div>
              {d.analysed_until && <div className="crumb">Phân tích tới {fTime(d.analysed_until)}</div>}
            </>
          )
        }
      </QueryState>

      <div className="sec" style={{ marginTop: 16 }}>
        Đồng hồ
      </div>
      <div className="list mlist">
        <QueryState q={meters} empty={<div className="empty">Không có</div>}>
          {(list) =>
            list.map((m) => (
              <MeterRow
                key={m.meter_code}
                m={m}
                dmaId={id}
                onClick={() => nav({ to: "/map", search: { meter: m.meter_code } })}
              />
            ))
          }
        </QueryState>
      </div>

      <div className="sec" style={{ marginTop: 16 }}>
        Cảnh báo
      </div>
      <QueryState q={alerts} empty={<div className="empty">Không có</div>}>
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
                      <small>Bắt đầu nghi rò</small>
                      <b>{fDateTime(a.leak_started_at)}</b>
                    </span>
                    <span>
                      <small>Lưu lượng dư</small>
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

      <div className="sec" style={{ marginTop: 16 }}>
        {CHART_LEGEND.night}
      </div>
      <QueryState q={night}>
        {(s) => (
          <>
            <SeriesChart series={s} height={170} ariaLabel={CHART_LEGEND.night} />
            <SeriesLegend series={s} />
          </>
        )}
      </QueryState>
    </>
  )
}

type MeterTab = "info" | "an"

function MeterPanel({ code, onClose }: { code: string; onClose: () => void }) {
  const nav = useNavigate()
  const q = useMeter(code)
  const [tab, setTab] = useState<MeterTab>("info")
  const m = q.data
  return (
    <>
      <div className="row">
        <h2 className="sp">{m?.name ?? ""}</h2>
        <IconButton icon="close" label="Đóng" onClick={onClose} />
      </div>
      <QueryState q={q}>
        {(m) => (
          <>
            <div className="crumb">
              {m.links
                .filter((l) => !l.valid_to)
                .map((l, i) => (
                  <span key={l.link_id}>
                    {i > 0 && ", "}
                    <a
                      href={`/map?dma=${l.dma_id}`}
                      onClick={(e) => {
                        e.preventDefault()
                        nav({ to: "/map", search: { dma: l.dma_id } })
                      }}
                    >
                      {l.dma_name}
                    </a>
                    {` ${signLabel(l.sign)}`}
                  </span>
                ))}
            </div>
            <div className="row" style={{ marginBottom: 8 }}>
              <MeterSendingTag sending={m.sending} />
            </div>
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                ["info", "Thông tin"],
                ["an", "Phân tích"],
              ]}
            />
            {tab === "info" ? <MeterInfo m={m} /> : <MeterAnalysis code={code} />}
          </>
        )}
      </QueryState>
    </>
  )
}

function MeterInfo({ m }: { m: Meter }) {
  return (
    <>
      <div style={{ marginTop: 12 }}>
        <Kpis
          items={[
            { label: "Lưu lượng", value: f1(m.last_q), unit: "m³/h" },
            { label: "Áp lực", value: f1(m.last_p), unit: "m" },
            { label: "Giờ", value: fDateTime(m.last_reading_at) },
          ]}
        />
      </div>
      <div className="box">
        <dl className="kv">
          {m.links
            .filter((l) => !l.valid_to)
            .map((l) => (
              <Row key={l.dma_id} k={l.dma_name} v={signLabel(l.sign)} />
            ))}
        </dl>
      </div>
    </>
  )
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <>
    <dt>{k}</dt>
    <dd>{v}</dd>
  </>
)

function MeterAnalysis({ code }: { code: string }) {
  const now = useNowIso()
  const [nights, setNights] = useState<30 | 60>(60)
  const rn = range(now, nights)
  const r7 = range(now, 7)
  const night = useSeries(rn ? { meter_code: code, grain: "night", ...rn } : null)
  const min15 = useSeries(r7 ? { meter_code: code, grain: "15m", ...r7 } : null)
  const pressure = useSeries(r7 ? { meter_code: code, grain: "15m", quantity: "pressure", ...r7 } : null)
  return (
    <>
      <div className="row" style={{ margin: "12px 0 6px" }}>
        <b className="sp">{CHART_LEGEND.night}</b>
        <Seg
          value={String(nights) as "30" | "60"}
          onChange={(k) => setNights(k === "30" ? 30 : 60)}
          items={[
            ["30", "30 đêm"],
            ["60", "60 đêm"],
          ]}
        />
      </div>
      <QueryState q={night}>
        {(s) => (
          <>
            <SeriesChart series={s} height={170} ariaLabel={CHART_LEGEND.night} />
            <SeriesLegend series={s} />
          </>
        )}
      </QueryState>
      <div className="sec" style={{ marginTop: 16 }}>
        Lưu lượng 15 phút
      </div>
      <QueryState q={min15}>
        {(s) => (
          <>
            <SeriesChart series={s} height={180} ariaLabel="Lưu lượng 15 phút" />
            <SeriesLegend series={s} />
          </>
        )}
      </QueryState>
      <div className="sec" style={{ marginTop: 16 }}>
        Áp lực (m)
      </div>
      <QueryState q={pressure}>
        {(s) => (
          <>
            <SeriesChart series={s} height={150} plain ariaLabel="Áp lực" />
            <SeriesLegend series={s} plain />
          </>
        )}
      </QueryState>
    </>
  )
}
