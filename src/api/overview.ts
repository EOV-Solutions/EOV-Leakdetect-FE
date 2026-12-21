/** Số tổng cả mạng lưới. BE: GET /overview. */

import { getJson } from "./client"
import type { Overview } from "./types"

export const getOverview = () => getJson<Overview>("/overview")
