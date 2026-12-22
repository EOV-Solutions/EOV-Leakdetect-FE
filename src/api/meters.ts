/** Đồng hồ tổng và số đo gốc. BE: GET /meters, GET /meters/{code}, GET /meters/{code}/readings. */

import { API, getJson } from "./client"
import type { IsoTime, Meter, RawReadingPage, Reading, ReadingStats, ReadingStep, Uuid } from "./types"

/** dma_id: chỉ đồng hồ đang thuộc DMA đó (vào hoặc ra). */
export const listMeters = (q: { dma_id?: Uuid } = {}) => getJson<Meter[]>("/meters", { dma_id: q.dma_id })

export const getMeter = (meter_code: string) => getJson<Meter>(`/meters/${encodeURIComponent(meter_code)}`)

const base = (code: string) => `/meters/${encodeURIComponent(code)}/readings`

/** Số đo Q, P gộp theo bước (trung bình). */
export const getReadings = (meter_code: string, from: IsoTime, to: IsoTime, step: ReadingStep = "15m") =>
  getJson<Reading[]>(base(meter_code), { from, to, step })

/** Trung bình, lớn nhất, nhỏ nhất, tổng lượng của khoảng. */
export const getReadingStats = (meter_code: string, from: IsoTime, to: IsoTime) =>
  getJson<ReadingStats>(`${base(meter_code)}/stats`, { from, to })

/** Số đo gốc, mới nhất trước, chia trang. */
export const getRawReadings = (meter_code: string, from: IsoTime, to: IsoTime, offset: number, limit: number) =>
  getJson<RawReadingPage>(`${base(meter_code)}/raw`, { from, to, offset, limit })

/** Đường dẫn tải tệp Excel số đo gốc (cookie phiên đi kèm). */
export const exportReadingsUrl = (meter_code: string, from: IsoTime, to: IsoTime) =>
  `${API}${base(meter_code)}/export?${new URLSearchParams({ from, to })}`
