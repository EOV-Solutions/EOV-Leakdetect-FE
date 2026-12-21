/**
 * Ranh DMA, vị trí đồng hồ: BE GET /map/geo.
 * Ảnh nền: /ekmap-proxy/... (Vite/nginx gắn khoá), xem EKMAP_TILE.
 */

import { getJson } from "./client"
import type { MapGeo } from "./types"

export const EKMAP_TILE = "/ekmap-proxy/v2/maps/raster/ctm/bright/{z}/{x}/{y}.png"

export const getMapGeo = () => getJson<MapGeo>("/map/geo")
