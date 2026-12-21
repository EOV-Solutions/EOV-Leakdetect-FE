/** Hình thu nhỏ ranh DMA (zThumb của demo). geometry lấy từ useMapGeo(). */

export function DmaThumb({
  geometry,
  color,
  size = 34,
}: {
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon | undefined
  color: string
  size?: number
}) {
  if (!geometry) return <svg className="zth" aria-hidden="true" />
  const ring = geometry.type === "Polygon" ? geometry.coordinates[0] : geometry.coordinates[0][0]
  const xs = ring.map((p) => p[0])
  const ys = ring.map((p) => p[1])
  const x0 = Math.min(...xs)
  const y1 = Math.max(...ys)
  const k = Math.cos((((Math.min(...ys) + y1) / 2) * Math.PI) / 180)
  const w = (Math.max(...xs) - x0) * k
  const h = y1 - Math.min(...ys)
  const sc = (size - 4) / Math.max(w, h, 1e-9)
  const ox = (size - w * sc) / 2
  const oy = (size - h * sc) / 2
  const d = `${ring.map((p, i) => `${i ? "L" : "M"}${(ox + (p[0] - x0) * k * sc).toFixed(1)} ${(oy + (y1 - p[1]) * sc).toFixed(1)}`).join("")}Z`
  return (
    <svg className="zth" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <path d={d} fill={color} fillOpacity=".22" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}
