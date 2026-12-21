/** Kết quả hiện trường: bảng nhãn – giá trị và ảnh (resKv của demo). */

import type { FieldReport } from "@/api/types"
import { Kv } from "@/components/ui"
import { fDateTime } from "@/core/format"
import { FIELD_CAUSE, FIELD_ITEM, FIELD_RESULT } from "@/core/labels"
import { PhotoGrid } from "./PhotoGrid"

export function FieldReportView({ r }: { r: FieldReport }) {
  const rows: [string, string][] = [["Kết quả", FIELD_RESULT[r.result]]]
  if (r.result !== "no_leak") {
    const item = r.item_code ? (FIELD_ITEM[r.item_code] ?? r.item_code) : "--"
    rows.push(
      ["Hạng mục", [item, r.diameter_mm ? `D${r.diameter_mm}` : "", r.material ?? ""].filter(Boolean).join(" ")],
      ["Nguyên nhân", r.cause_code ? (FIELD_CAUSE[r.cause_code] ?? r.cause_code) : "--"],
      ["Nước thất thoát", r.loss_lpm != null ? `${r.loss_lpm} l/phút` : "--"],
    )
  }
  rows.push(["Bắt đầu", fDateTime(r.started_at)], ["Kết thúc", fDateTime(r.ended_at)])
  if (r.note) rows.push(["Ghi chú", r.note])
  rows.push(["Người gửi", `${r.submitted_by}, ${fDateTime(r.submitted_at)}`])
  return (
    <>
      <Kv rows={rows} />
      <PhotoGrid photos={r.photos} />
    </>
  )
}
