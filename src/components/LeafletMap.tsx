/**
 * Bản đồ Leaflet với nền eKMap, và các lớp dựng sẵn: ranh DMA, đồng hồ.
 *
 *   <LeafletMap className="leaf" fit={bounds}>
 *     <DmaLayer items={[{ dma_id, geometry, color, selected }]} onClick={(id) => …} tooltip={(id) => name} />
 *     <MeterLayer items={[{ meter_code, lat, lon, color }]} onClick={(code) => …} />
 *   </LeafletMap>
 *
 * Cần lớp khác: dùng useLeaflet() lấy đối tượng L.Map trong con của <LeafletMap>.
 */

import L from "leaflet"
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react"
import { EKMAP_TILE } from "@/api/map"

const Ctx = createContext<L.Map | null>(null)

/** Đối tượng bản đồ; chỉ dùng trong con của <LeafletMap>. */
export function useLeaflet(): L.Map {
  const m = useContext(Ctx)
  if (!m) throw new Error("useLeaflet phải nằm trong LeafletMap")
  return m
}

/** Đọc giá trị biến CSS (màu) để đưa cho Leaflet, vì Leaflet vẽ canvas/SVG không hiểu var(). */
export function cssColor(v: string): string {
  const m = /^var\((--[\w-]+)\)$/.exec(v.trim())
  if (!m) return v
  const probe = document.createElement("span")
  probe.style.color = v
  document.body.appendChild(probe)
  const c = getComputedStyle(probe).color
  probe.remove()
  return c || v
}

export function LeafletMap({
  center = [21.09, 105.82],
  zoom = 12,
  fit,
  className,
  interactive = true,
  zoomControl = true,
  children,
}: {
  center?: [number, number]
  zoom?: number
  /** Khung cần thấy; đổi giá trị thì bản đồ bay tới. */
  fit?: L.LatLngBoundsExpression | null
  className?: string
  /** false: bản đồ nhỏ, không kéo, không phóng (thẻ việc trên điện thoại). */
  interactive?: boolean
  zoomControl?: boolean
  children?: ReactNode
}) {
  const el = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<L.Map | null>(null)

  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ tạo bản đồ một lần
  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, {
      center,
      zoom,
      zoomControl: zoomControl && interactive,
      attributionControl: false,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
    })
    L.tileLayer(EKMAP_TILE, { maxZoom: 19 }).addTo(m)
    setMap(m)
    const ro = new ResizeObserver(() => m.invalidateSize())
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      m.remove()
      setMap(null)
    }
  }, [])

  const fitKey = fit ? JSON.stringify(fit) : ""
  // biome-ignore lint/correctness/useExhaustiveDependencies: bay khi khung đổi (so theo fitKey)
  useEffect(() => {
    if (map && fit) map.fitBounds(fit as L.LatLngBoundsExpression, { padding: [24, 24], maxZoom: 16 })
  }, [map, fitKey])

  return (
    <div ref={el} className={className ?? "leaf"}>
      {map && <Ctx.Provider value={map}>{children}</Ctx.Provider>}
    </div>
  )
}

export interface DmaShape {
  dma_id: string
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon
  /** Màu theo trạng thái, ví dụ DMA_STATUS[s].color ("var(--leak)"). */
  color: string
  selected?: boolean
}

/** Ranh DMA tô màu. */
export function DmaLayer({
  items,
  onClick,
  tooltip,
}: {
  items: DmaShape[]
  onClick?: (dma_id: string) => void
  tooltip?: (dma_id: string) => string
}) {
  const map = useLeaflet()
  const cb = useRef({ onClick, tooltip })
  cb.current = { onClick, tooltip }
  useEffect(() => {
    const g = L.layerGroup().addTo(map)
    for (const d of items) {
      const c = cssColor(d.color)
      const ly = L.geoJSON({ type: "Feature", geometry: d.geometry, properties: {} } as GeoJSON.Feature, {
        style: {
          color: c,
          weight: d.selected ? 3 : 1.6,
          fillColor: c,
          fillOpacity: d.selected ? 0.35 : 0.18,
        },
      })
      const tip = cb.current.tooltip?.(d.dma_id)
      if (tip) ly.bindTooltip(tip, { sticky: true })
      ly.on("click", () => cb.current.onClick?.(d.dma_id))
      ly.addTo(g)
    }
    return () => {
      g.remove()
    }
  }, [map, items])
  return null
}

export interface MeterPoint {
  meter_code: string
  lat: number
  lon: number
  /** Màu chấm (Đang gửi / Không gửi số). */
  color: string
  /** Viền màu khác, ví dụ có bất thường. */
  ring?: string
  selected?: boolean
}

/** Đồng hồ tổng: chấm tròn. */
export function MeterLayer({
  items,
  onClick,
  tooltip,
}: {
  items: MeterPoint[]
  onClick?: (meter_code: string) => void
  tooltip?: (meter_code: string) => string
}) {
  const map = useLeaflet()
  const cb = useRef({ onClick, tooltip })
  cb.current = { onClick, tooltip }
  useEffect(() => {
    const g = L.layerGroup().addTo(map)
    for (const m of items) {
      const mk = L.circleMarker([m.lat, m.lon], {
        radius: m.selected ? 9 : 6.5,
        color: m.ring ? cssColor(m.ring) : "#fff",
        weight: m.ring ? 3 : 2,
        fillColor: cssColor(m.color),
        fillOpacity: 1,
      })
      const tip = cb.current.tooltip?.(m.meter_code)
      if (tip) mk.bindTooltip(tip)
      mk.on("click", () => cb.current.onClick?.(m.meter_code))
      mk.addTo(g)
    }
    return () => {
      g.remove()
    }
  }, [map, items])
  return null
}

/** Khung bao các hình (để truyền vào fit). */
export function boundsOf(
  geoms: (GeoJSON.Polygon | GeoJSON.MultiPolygon)[],
  points: [number, number][] = [],
): L.LatLngBoundsExpression | null {
  const ll: [number, number][] = [...points]
  for (const g of geoms) {
    const rings = g.type === "Polygon" ? g.coordinates : g.coordinates.flat()
    for (const r of rings) for (const [x, y] of r) ll.push([y, x])
  }
  return ll.length ? (ll as L.LatLngBoundsExpression) : null
}
