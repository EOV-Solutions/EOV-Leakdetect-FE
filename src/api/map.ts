/**
 * Ranh DMA, vị trí đồng hồ: BE GET /map/geo.
 * Ảnh nền eKMap: xem components/MapView.tsx.
 */

import { getJson } from "./client"
import type { MapGeo } from "./types"

export const getMapGeo = () => getJson<MapGeo>("/map/geo")
