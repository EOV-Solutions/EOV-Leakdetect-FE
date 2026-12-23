/**
 * Bản đồ MapLibre (WebGL) với nền eKMap, và các lớp dựng sẵn: ranh DMA, đồng hồ.
 *
 *   <MapView className="leaf" fit={bounds}>
 *     <DmaLayer items={[{ dma_id, geometry, color, selected }]} onClick={(id) => …} tooltip={(id) => name} />
 *     <MeterLayer items={[{ meter_code, lat, lon, color }]} onClick={(code) => …} />
 *   </MapView>
 *
 * Nền eKMap đi qua /ekmap-proxy (Vite ở máy, nginx khi triển khai gắn khoá và cache).
 * Lớp của app có id bắt đầu bằng "ld-" và được giữ lại khi đổi nền.
 */

import maplibregl, { type StyleSpecification } from "maplibre-gl"
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react"
import adminThumb from "@/assets/basemap/admin.webp"
import mapThumb from "@/assets/basemap/map.webp"
import satThumb from "@/assets/basemap/sat.webp"
import { IconButton } from "@/components/Icon"

/** [lat, lon] */
export type LatLon = [number, number]

type BaseId = "map" | "sat" | "admin"

const raster = (tiles: string): StyleSpecification => ({
  version: 8,
  sources: { "base-source": { type: "raster", tiles: [tiles], tileSize: 256, maxzoom: 19 } },
  layers: [{ id: "base-layer", type: "raster", source: "base-source" }],
})

const BASES: Record<BaseId, { label: string; thumb: string; style: () => string | StyleSpecification }> = {
  map: {
    label: "Bản đồ",
    thumb: mapThumb,
    style: () => raster("/ekmap-proxy/v2/maps/raster/ctm/bright/{z}/{x}/{y}.png"),
  },
  sat: {
    label: "Vệ tinh",
    thumb: satThumb,
    style: () => "/ekmap-proxy/maps/styles/satellite/standard/style.json",
  },
  admin: {
    label: "Hành chính",
    thumb: adminThumb,
    style: () => raster("/ekmap-proxy/v1/maps/adminmap2025/{z}/{x}/{y}.png"),
  },
}
const BASE_KEY = "ld-basemap"

function savedBase(): BaseId {
  try {
    const v = localStorage.getItem(BASE_KEY)
    if (v === "map" || v === "sat" || v === "admin") return v
  } catch {}
  return "map"
}

/** Mọi URL tuyệt đối của eKMap (trong style.json vệ tinh) cũng đi qua /ekmap-proxy. */
function transformRequest(url: string) {
  let u = url.replace("https://api.ekgis.vn", "/ekmap-proxy")
  if (u.startsWith("/")) u = `${window.location.origin}${u}`
  return { url: u }
}

/** Giữ nguồn và lớp "ld-" khi đổi nền. */
function keepAppLayers(prev: StyleSpecification | undefined, next: StyleSpecification): StyleSpecification {
  if (!prev) return next
  const sources = { ...next.sources }
  for (const [k, v] of Object.entries(prev.sources)) if (k.startsWith("ld-")) sources[k] = v
  return { ...next, sources, layers: [...next.layers, ...prev.layers.filter((l) => l.id.startsWith("ld-"))] }
}

const Ctx = createContext<maplibregl.Map | null>(null)

/** Đối tượng bản đồ; chỉ dùng trong con của <MapView>. */
export function useMap(): maplibregl.Map {
  const m = useContext(Ctx)
  if (!m) throw new Error("useMap phải nằm trong MapView")
  return m
}

/** Đọc giá trị biến CSS (màu) để đưa cho MapLibre, vì WebGL không hiểu var(). */
const colorCache = new Map<string, string>()
export function cssColor(v: string): string {
  const m = /^var\((--[\w-]+)\)$/.exec(v.trim())
  if (!m) return v
  const hit = colorCache.get(v)
  if (hit) return hit
  const probe = document.createElement("span")
  probe.style.color = v
  document.body.appendChild(probe)
  const c = getComputedStyle(probe).color || v
  probe.remove()
  colorCache.set(v, c)
  return c
}

function toBounds(pts: LatLon[]): maplibregl.LngLatBoundsLike | null {
  if (!pts.length) return null
  let [s, w, n, e] = [90, 180, -90, -180]
  for (const [lat, lon] of pts) {
    s = Math.min(s, lat)
    n = Math.max(n, lat)
    w = Math.min(w, lon)
    e = Math.max(e, lon)
  }
  return [
    [w, s],
    [e, n],
  ]
}

export function MapView({
  center = [21.09, 105.82],
  zoom = 12,
  fit,
  className,
  interactive = true,
  zoomControl = true,
  baseSwitch = interactive,
  children,
}: {
  /** [lat, lon] */
  center?: LatLon
  zoom?: number
  /** Các điểm [lat, lon] cần thấy; đổi giá trị thì bản đồ bay tới. */
  fit?: LatLon[] | null
  className?: string
  /** false: bản đồ nhỏ, không kéo, không phóng (thẻ việc trên điện thoại). */
  interactive?: boolean
  zoomControl?: boolean
  baseSwitch?: boolean
  children?: ReactNode
}) {
  const el = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<maplibregl.Map | null>(null)
  const [base, setBase] = useState<BaseId>(savedBase)
  const baseRef = useRef(base)

  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ tạo bản đồ một lần
  useEffect(() => {
    if (!el.current) return
    const m = new maplibregl.Map({
      container: el.current,
      style: BASES[baseRef.current].style(),
      center: [center[1], center[0]],
      zoom,
      interactive,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      fadeDuration: 0,
      transformRequest,
    })
    m.touchZoomRotate.disableRotation()
    // Có kiểu nền là vẽ vùng, đồng hồ ngay; không chờ "load" vì sự kiện đó đợi tải xong mọi ô ảnh nền.
    m.once("style.load", () => setMap(m))
    // Đổi cỡ canvas làm nó trắng tới khung hình sau: vẽ lại ngay để không nháy khi kéo khung, thu gọn thanh chức năng.
    const ro = new ResizeObserver(() => {
      m.resize()
      m.redraw()
    })
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      m.remove()
      setMap(null)
    }
  }, [])

  useEffect(() => {
    if (!map || baseRef.current === base) return
    baseRef.current = base
    try {
      localStorage.setItem(BASE_KEY, base)
    } catch {}
    map.setStyle(BASES[base].style(), { transformStyle: keepAppLayers })
  }, [map, base])

  const fitKey = fit ? JSON.stringify(fit) : ""
  const fitted = useRef(false)
  // biome-ignore lint/correctness/useExhaustiveDependencies: bay khi khung đổi (so theo fitKey)
  useEffect(() => {
    const b = fit ? toBounds(fit) : null
    if (!map || !b) return
    map.fitBounds(b, { padding: 32, maxZoom: 16, duration: fitted.current ? 500 : 0 })
    fitted.current = true
  }, [map, fitKey])

  return (
    <div ref={el} className={className ?? "leaf"}>
      {map && <Ctx.Provider value={map}>{children}</Ctx.Provider>}
      {interactive && (zoomControl || baseSwitch) && (
        <div className="mctl">
          {zoomControl && (
            <div className="mctl-g">
              <IconButton icon="plus" label="Phóng to" onClick={() => map?.zoomIn()} />
              <IconButton icon="minus" label="Thu nhỏ" onClick={() => map?.zoomOut()} />
            </div>
          )}
          {baseSwitch && <BasePicker value={base} onChange={setBase} />}
        </div>
      )}
    </div>
  )
}

/** Nút chọn bản đồ nền: bấm mở bảng ảnh thu nhỏ; chọn xong, bấm ra ngoài hoặc Esc thì đóng. */
function BasePicker({ value, onChange }: { value: BaseId; onChange: (b: BaseId) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    document.addEventListener("pointerdown", out, true)
    document.addEventListener("keydown", esc)
    return () => {
      document.removeEventListener("pointerdown", out, true)
      document.removeEventListener("keydown", esc)
    }
  }, [open])
  return (
    <div className="mctl-g" ref={box}>
      <IconButton
        icon="layers"
        label="Bản đồ nền"
        size={19}
        className={open ? "on" : undefined}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div className="bpick">
          <header>
            <b>Bản đồ nền</b>
            <IconButton icon="close" label="Đóng" size={14} onClick={() => setOpen(false)} />
          </header>
          <div className="bpick-l">
            {(Object.keys(BASES) as BaseId[]).map((k) => (
              <button
                type="button"
                key={k}
                className={k === value ? "on" : undefined}
                aria-pressed={k === value}
                onClick={() => {
                  onChange(k)
                  setOpen(false)
                }}
              >
                <img src={BASES[k].thumb} alt="" />
                {BASES[k].label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** Bật tắt các lớp; đổi nền vẫn giữ vì kiểu hiện nằm trong lớp được giữ lại. */
function setVisible(map: maplibregl.Map, layers: string[], visible: boolean) {
  for (const l of layers) if (map.getLayer(l)) map.setLayoutProperty(l, "visibility", visible ? "visible" : "none")
}

/** Thêm hoặc cập nhật một nguồn GeoJSON. */
function setGeo(map: maplibregl.Map, id: string, data: GeoJSON.FeatureCollection) {
  const src = map.getSource(id) as maplibregl.GeoJSONSource | undefined
  if (src) src.setData(data)
  else map.addSource(id, { type: "geojson", data })
}

/** Gắn click + chú thích khi rê chuột cho một lớp; trả hàm gỡ. */
function bindLayer(
  map: maplibregl.Map,
  layer: string,
  key: string,
  cb: { current: { onClick?: (k: string) => void; tooltip?: (k: string) => string } },
  skip?: (e: maplibregl.MapLayerMouseEvent) => boolean,
) {
  const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: "maptip", offset: 10 })
  const click = (e: maplibregl.MapLayerMouseEvent) => {
    if (skip?.(e)) return
    const k = e.features?.[0]?.properties?.[key]
    if (k != null) cb.current.onClick?.(String(k))
  }
  const move = (e: maplibregl.MapLayerMouseEvent) => {
    if (skip?.(e)) {
      pop.remove()
      return
    }
    const k = e.features?.[0]?.properties?.[key]
    if (cb.current.onClick) map.getCanvas().style.cursor = "pointer"
    const t = k != null ? cb.current.tooltip?.(String(k)) : undefined
    if (t) pop.setLngLat(e.lngLat).setText(t).addTo(map)
    else pop.remove()
  }
  const leave = () => {
    map.getCanvas().style.cursor = ""
    pop.remove()
  }
  map.on("click", layer, click)
  map.on("mousemove", layer, move)
  map.on("mouseleave", layer, leave)
  return () => {
    map.off("click", layer, click)
    map.off("mousemove", layer, move)
    map.off("mouseleave", layer, leave)
    pop.remove()
  }
}

const DMA_SRC = "ld-dma"
const DMA_FILL = "ld-dma-fill"
const DMA_LINE = "ld-dma-line"
/** Viền trắng dưới đường ranh, để ranh nổi trên mọi nền. */
const DMA_CASING = "ld-dma-casing"
const METER_SRC = "ld-meter"
const METER_DOT = "ld-meter-dot"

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
  visible = true,
  onClick,
  tooltip,
}: {
  items: DmaShape[]
  visible?: boolean
  onClick?: (dma_id: string) => void
  tooltip?: (dma_id: string) => string
}) {
  const map = useMap()
  const cb = useRef({ onClick, tooltip })
  cb.current = { onClick, tooltip }

  useEffect(() => {
    setGeo(map, DMA_SRC, { type: "FeatureCollection", features: [] })
    const before = map.getLayer(METER_DOT) ? METER_DOT : undefined
    map.addLayer(
      {
        id: DMA_FILL,
        type: "fill",
        source: DMA_SRC,
        paint: {
          "fill-color": ["get", "color"],
          "fill-opacity": ["case", ["get", "sel"], 0.5, 0.3],
        },
      },
      before,
    )
    // Vùng đang chọn vẽ sau cùng để viền không bị vùng bên cạnh đè.
    const layout = { "line-join": "round", "line-sort-key": ["case", ["get", "sel"], 1, 0] } as const
    map.addLayer(
      {
        id: DMA_CASING,
        type: "line",
        source: DMA_SRC,
        layout: layout as unknown as maplibregl.LineLayerSpecification["layout"],
        paint: { "line-color": "#fff", "line-opacity": 0.9, "line-width": ["case", ["get", "sel"], 9, 4.5] },
      },
      before,
    )
    map.addLayer(
      {
        id: DMA_LINE,
        type: "line",
        source: DMA_SRC,
        layout: layout as unknown as maplibregl.LineLayerSpecification["layout"],
        paint: {
          "line-color": ["case", ["get", "sel"], cssColor("var(--acc)"), ["get", "color"]],
          "line-width": ["case", ["get", "sel"], 4.5, 2.2],
        },
      },
      before,
    )
    const unbind = bindLayer(
      map,
      DMA_FILL,
      "dma_id",
      cb,
      (e) => !!map.getLayer(METER_DOT) && map.queryRenderedFeatures(e.point, { layers: [METER_DOT] }).length > 0,
    )
    return () => {
      unbind()
      if (!map.style) return
      for (const l of [DMA_LINE, DMA_CASING, DMA_FILL]) if (map.getLayer(l)) map.removeLayer(l)
      if (map.getSource(DMA_SRC)) map.removeSource(DMA_SRC)
    }
  }, [map])

  useEffect(() => {
    setGeo(map, DMA_SRC, {
      type: "FeatureCollection",
      features: items.map((d) => ({
        type: "Feature",
        geometry: d.geometry,
        properties: { dma_id: d.dma_id, color: cssColor(d.color), sel: !!d.selected },
      })),
    })
  }, [map, items])
  useEffect(() => setVisible(map, [DMA_FILL, DMA_CASING, DMA_LINE], visible), [map, visible])
  return null
}

export interface MeterPoint {
  meter_code: string
  lat: number
  lon: number
  /** Màu biểu tượng đồng hồ. */
  color: string
  selected?: boolean
}

const METER_IMG = "ld-m|"

/** Vẽ biểu tượng đồng hồ (giống MeterIcon) vào ảnh cho MapLibre; id = "ld-m|<màu>". */
function meterImage(color: string): ImageData {
  const r = 2
  const s = 26 * r
  const c = document.createElement("canvas")
  c.width = s
  c.height = s
  const g = c.getContext("2d") as CanvasRenderingContext2D
  g.scale(r, r)
  g.translate(1, 1)
  g.shadowColor = "rgba(0,0,0,.35)"
  g.shadowBlur = 2
  g.shadowOffsetY = 1
  g.beginPath()
  g.arc(12, 12, 10.5, 0, Math.PI * 2)
  g.fillStyle = color
  g.fill()
  g.shadowColor = "transparent"
  g.lineWidth = 1.6
  g.strokeStyle = "#fff"
  g.stroke()
  g.lineWidth = 1.7
  g.lineCap = "round"
  g.stroke(new Path2D("M7.2 14.6a5 5 0 1 1 9.6 0"))
  g.stroke(new Path2D("M12 13.4l2.6-3.2"))
  g.beginPath()
  g.arc(12, 13.6, 1.3, 0, Math.PI * 2)
  g.fillStyle = "#fff"
  g.fill()
  return g.getImageData(0, 0, s, s)
}

/** Đồng hồ tổng: biểu tượng đồng hồ tô màu. */
export function MeterLayer({
  items,
  visible = true,
  onClick,
  tooltip,
}: {
  items: MeterPoint[]
  visible?: boolean
  onClick?: (meter_code: string) => void
  tooltip?: (meter_code: string) => string
}) {
  const map = useMap()
  const cb = useRef({ onClick, tooltip })
  cb.current = { onClick, tooltip }

  useEffect(() => {
    // Ảnh tạo khi cần (cả sau khi đổi nền, vì đổi nền làm mất ảnh đã thêm).
    const missing = (e: { id: string }) => {
      if (e.id.startsWith(METER_IMG) && !map.hasImage(e.id))
        map.addImage(e.id, meterImage(e.id.slice(METER_IMG.length)), { pixelRatio: 2 })
    }
    map.on("styleimagemissing", missing)
    setGeo(map, METER_SRC, { type: "FeatureCollection", features: [] })
    map.addLayer({
      id: METER_DOT,
      type: "symbol",
      source: METER_SRC,
      layout: {
        "icon-image": ["get", "img"],
        "icon-size": ["case", ["get", "sel"], 1.45, 1],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "symbol-sort-key": ["case", ["get", "sel"], 1, 0],
      },
    })
    const unbind = bindLayer(map, METER_DOT, "meter_code", cb)
    return () => {
      unbind()
      map.off("styleimagemissing", missing)
      if (!map.style) return
      if (map.getLayer(METER_DOT)) map.removeLayer(METER_DOT)
      if (map.getSource(METER_SRC)) map.removeSource(METER_SRC)
    }
  }, [map])

  useEffect(() => {
    setGeo(map, METER_SRC, {
      type: "FeatureCollection",
      features: items.map((m) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [m.lon, m.lat] },
        properties: { meter_code: m.meter_code, img: METER_IMG + cssColor(m.color), sel: !!m.selected },
      })),
    })
  }, [map, items])
  useEffect(() => setVisible(map, [METER_DOT], visible), [map, visible])
  return null
}

/** Các điểm [lat, lon] bao các hình (để truyền vào fit). */
export function boundsOf(geoms: (GeoJSON.Polygon | GeoJSON.MultiPolygon)[], points: LatLon[] = []): LatLon[] | null {
  const ll: LatLon[] = [...points]
  for (const g of geoms) {
    const rings = g.type === "Polygon" ? g.coordinates : g.coordinates.flat()
    for (const r of rings) for (const [x, y] of r) ll.push([y, x])
  }
  return ll.length ? ll : null
}
