/** Màn Tổng quan. BE: GET /overview, /overview/dma-nights, /overview/dma-days */

import { getJson } from "./client"
import type { DmaNights, NetworkDmaDays, Overview } from "./types"

export const getOverview = () => getJson<Overview>("/overview")
export const getDmaNights = () => getJson<DmaNights>("/overview/dma-nights")
export const getDmaDays = () => getJson<NetworkDmaDays>("/overview/dma-days")
