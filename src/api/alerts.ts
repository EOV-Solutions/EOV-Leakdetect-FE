/**
 * Cảnh báo nghi rò rỉ. BE:
 * GET /alerts?filter=, GET /alerts/{id}, POST /alerts/{id}/assign, PATCH /alerts/{id}/priority,
 * POST /alerts/{id}/conclusion, POST /alerts/{id}/close.
 * Lỗi 409 "alert_updated": người khác vừa sửa (báo "Cảnh báo vừa được cập nhật").
 */

import { getJson, sendJson } from "./client"
import type {
  AlertDetail,
  AlertListFilter,
  AlertSummary,
  AssignInput,
  CloseInput,
  ConclusionInput,
  PriorityInput,
  Uuid,
} from "./types"

export const listAlerts = (q: { filter?: AlertListFilter; dma_id?: Uuid } = {}) =>
  getJson<AlertSummary[]>("/alerts", { filter: q.filter, dma_id: q.dma_id })

export const getAlert = (alert_id: Uuid) => getJson<AlertDetail>(`/alerts/${alert_id}`)

/** Giao hoặc giao lại, gia hạn. */
export const assignAlert = (alert_id: Uuid, input: AssignInput) =>
  sendJson<AlertDetail>("POST", `/alerts/${alert_id}/assign`, input)

export const setPriority = (alert_id: Uuid, input: PriorityInput) =>
  sendJson<AlertDetail>("PATCH", `/alerts/${alert_id}/priority`, input)

export const saveConclusion = (alert_id: Uuid, input: ConclusionInput) =>
  sendJson<AlertDetail>("POST", `/alerts/${alert_id}/conclusion`, input)

/** Khi còn lần nghi rò rỉ đang diễn ra phải có confirm_ai_open = true, không thì lỗi 409 "ai_still_open". */
export const closeAlert = (alert_id: Uuid, input: CloseInput) =>
  sendJson<AlertDetail>("POST", `/alerts/${alert_id}/close`, input)
