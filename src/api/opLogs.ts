/**
 * Nhật ký vận hành. BE: GET /op-logs, POST /op-logs, PUT /op-logs/{id}, POST /op-logs/{id}/cancel.
 * Không xoá hẳn, chỉ huỷ có lý do. Nhật ký khoá (trùng cảnh báo đã đóng): lỗi 409 "op_log_locked".
 */

import { getJson, sendJson } from "./client"
import type { OpLog, OpLogInput, OpLogQuery, Uuid } from "./types"

export const listOpLogs = (q: OpLogQuery = {}) =>
  getJson<OpLog[]>("/op-logs", {
    include_cancelled: q.include_cancelled || undefined,
    dma_id: q.dma_id,
    op_type: q.op_type,
  })

export const createOpLog = (input: OpLogInput) => sendJson<OpLog>("POST", "/op-logs", input)

/** `version`: bản đang có, để BE báo 409 "op_log_updated" khi người khác vừa sửa. */
export const updateOpLog = (op_log_id: Uuid, input: OpLogInput & { version?: number }) =>
  sendJson<OpLog>("PUT", `/op-logs/${op_log_id}`, input)

export const cancelOpLog = (op_log_id: Uuid, reason: string) =>
  sendJson<OpLog>("POST", `/op-logs/${op_log_id}/cancel`, { reason })
