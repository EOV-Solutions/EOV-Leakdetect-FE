/** Chuỗi phân tích để vẽ biểu đồ. BE: GET /series?meter_code=|dma_id=&grain=&from=&to=&quantity= */

import { getJson } from "./client"
import type { PeriodQuery, PeriodSummary, Series, SeriesQuery } from "./types"

export const getSeries = (q: SeriesQuery) =>
  getJson<Series>("/series", {
    meter_code: q.meter_code,
    dma_id: q.dma_id,
    grain: q.grain,
    from: q.from,
    to: q.to,
    quantity: q.quantity,
  })

/** Kết quả AI theo khung giờ của một ngày. BE: GET /periods?meter_code=|dma_id=&date=&quantity= */
export const getPeriods = (q: PeriodQuery) =>
  getJson<PeriodSummary[]>("/periods", {
    meter_code: q.meter_code,
    dma_id: q.dma_id,
    date: q.date,
    quantity: q.quantity,
  })
