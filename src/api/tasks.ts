/**
 * Việc của đội hiện trường. BE: GET /my-tasks, POST /alerts/{id}/field-reports (multipart, có ảnh),
 * PUT /field-reports/{id} (sửa tới khi có kết luận).
 */

import { getJson, sendForm } from "./client"
import type { FieldReport, FieldReportCreate, FieldReportInput, FieldReportUpdate, Task, Uuid } from "./types"

export const listMyTasks = () => getJson<Task[]>("/my-tasks")

function form(input: FieldReportInput) {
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
  }))
    if (v != null && v !== "") f.set(k, String(v))
  for (const p of input.photos) f.append("photos", p)
  return f
}

export const submitFieldReport = (alert_id: Uuid, input: FieldReportCreate) => {
  const f = form(input)
  f.set("client_ref", input.client_ref)
  return sendForm<FieldReport>("POST", `/alerts/${alert_id}/field-reports`, f)
}

/** Lỗi 409 "report_locked" khi điều hành viên đã lưu kết luận. */
export const updateFieldReport = (report_id: Uuid, input: FieldReportUpdate) => {
  const f = form(input)
  for (const u of input.remove_photo_urls) f.append("remove_photo_urls", u)
  return sendForm<FieldReport>("PUT", `/field-reports/${report_id}`, f)
}

/** Mã lần gửi (uuid v4). Không dùng crypto.randomUUID: trình duyệt chỉ có hàm đó trên https. */
export function newClientRef(): Uuid {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
