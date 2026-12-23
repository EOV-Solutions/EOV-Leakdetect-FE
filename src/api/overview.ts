/** Màn Tổng quan. BE: GET /overview, /overview/compare, /overview/dma-nights, /overview/usual */

import { getJson } from "./client"
import type { AgainstUsual, DmaNights, NetworkSeries, Overview, UsualOf } from "./types"

export const getOverview = () => getJson<Overview>("/overview")
/** Chỉ lấy số đo của những DMA (dma_id) hoặc đồng hồ (meter_code) đang chọn. */
export const getNetworkSeries = (days: string, kind: "dma_id" | "meter_code", ids: string[]) =>
  getJson<NetworkSeries>(`/overview/compare?${new URLSearchParams([["days", days], ...ids.map((x) => [kind, x])])}`)
export const getAgainstUsual = (days: string, of: UsualOf) => getJson<AgainstUsual>("/overview/usual", { days, of })
export const getDmaNights = () => getJson<DmaNights>("/overview/dma-nights")
