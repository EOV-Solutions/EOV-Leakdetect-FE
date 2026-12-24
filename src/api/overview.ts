/** Màn Tổng quan. BE: GET /overview, /overview/dma-nights, /overview/dma-days, /overview/meter-pressure */

import { getJson } from "./client"
import type { DmaNights, NetworkDmaDays, NetworkPressureDays, Overview } from "./types"

export const getOverview = () => getJson<Overview>("/overview")
export const getDmaNights = () => getJson<DmaNights>("/overview/dma-nights")
export const getDmaDays = () => getJson<NetworkDmaDays>("/overview/dma-days")
export const getMeterPressure = () => getJson<NetworkPressureDays>("/overview/meter-pressure")
