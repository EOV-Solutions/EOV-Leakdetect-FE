/** Vùng DMA. BE: GET /dmas, GET /dmas/{dma_id}, GET /dmas/{dma_id}/balance?from=&to=. */

import { getJson } from "./client"
import type { Dma, DmaBalance, IsoTime, Uuid } from "./types"

export const listDmas = () => getJson<Dma[]>("/dmas")
export const getDma = (dma_id: Uuid) => getJson<Dma>(`/dmas/${dma_id}`)
export const getDmaBalance = (dma_id: Uuid, from: IsoTime, to: IsoTime) =>
  getJson<DmaBalance>(`/dmas/${dma_id}/balance`, { from, to })
