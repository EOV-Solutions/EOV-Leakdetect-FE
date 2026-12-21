/** Vùng DMA. BE: GET /dmas, GET /dmas/{dma_id}. */

import { getJson } from "./client"
import type { Dma, Uuid } from "./types"

export const listDmas = () => getJson<Dma[]>("/dmas")
export const getDma = (dma_id: Uuid) => getJson<Dma>(`/dmas/${dma_id}`)
