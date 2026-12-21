/**
 * Việc của đội hiện trường. BE: GET /my-tasks, POST /alerts/{id}/field-reports (multipart, có ảnh),
 * PUT /field-reports/{id} (sửa tới khi có kết luận).
 */

import { getJson, sendForm } from "./client"
import type { FieldReport, FieldReportInput, Task, Uuid } from "./types"

export const listMyTasks = () => getJson<Task[]>("/my-tasks")

function form(input: FieldReportInput, extra: Record<string, string> = {}) {
  const f = new FormData()
  f.set("result", input.result)
  for (const [k, v] of Object.entries({
    item_code: input.item_code,
    cause_code: input.cause_code,
    diameter_mm: input.diameter_mm,
    material: input.material,
    loss_lpm: input.loss_lpm,
    started_at: input.started_at,
    ended_at: input.ended_at,
    note: input.note,
    ...extra,
  }))
    if (v != null && v !== "") f.set(k, String(v))
  for (const p of input.photos) f.append("photos", p)
  return f
}

export const submitFieldReport = (alert_id: Uuid, input: FieldReportInput) =>
  sendForm<FieldReport>("POST", `/alerts/${alert_id}/field-reports`, form(input, { client_ref: crypto.randomUUID() }))

/** Lỗi 409 "report_locked" khi điều hành viên đã lưu kết luận. */
export const updateFieldReport = (report_id: Uuid, input: FieldReportInput) =>
  sendForm<FieldReport>("PUT", `/field-reports/${report_id}`, form(input))
