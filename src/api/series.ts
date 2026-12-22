/** Chuỗi phân tích để vẽ biểu đồ. BE: GET /series?meter_code=|dma_id=&grain=&from=&to=&quantity=&step= */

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
    step: q.step,
  })

/** Kết quả AI theo khung giờ của một ngày. BE: GET /periods?meter_code=|dma_id=&date= */
export const getPeriods = (q: PeriodQuery) =>
  getJson<PeriodSummary[]>("/periods", { meter_code: q.meter_code, dma_id: q.dma_id, date: q.date })
