/** Chuỗi phân tích để vẽ biểu đồ. BE: GET /series?meter_code=|dma_id=&grain=&from=&to=&quantity= */

import { getJson } from "./client"
import type { Series, SeriesQuery } from "./types"

export const getSeries = (q: SeriesQuery) =>
  getJson<Series>("/series", {
    meter_code: q.meter_code,
    dma_id: q.dma_id,
    grain: q.grain,
    from: q.from,
    to: q.to,
    quantity: q.quantity,
  })
