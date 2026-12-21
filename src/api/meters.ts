/** Đồng hồ tổng và số đo gốc. BE: GET /meters, GET /meters/{code}, GET /meters/{code}/readings. */

import { getJson } from "./client"
import type { IsoTime, Meter, Reading, Uuid } from "./types"

/** dma_id: chỉ đồng hồ đang thuộc DMA đó (vào hoặc ra). */
export const listMeters = (q: { dma_id?: Uuid } = {}) => getJson<Meter[]>("/meters", { dma_id: q.dma_id })

export const getMeter = (meter_code: string) => getJson<Meter>(`/meters/${encodeURIComponent(meter_code)}`)

/** Số đo Q, P mỗi 15 phút. */
export const getReadings = (meter_code: string, from: IsoTime, to: IsoTime) =>
  getJson<Reading[]>(`/meters/${encodeURIComponent(meter_code)}/readings`, { from, to })
