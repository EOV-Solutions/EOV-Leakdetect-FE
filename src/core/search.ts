/** Tham số trên đường dẫn của từng màn (?dma=…&tab=…). Giá trị lạ thì bỏ. */

import type { AlertListFilter, OpType } from "@/api/types"

const str = (v: unknown) => (typeof v === "number" ? String(v) : typeof v === "string" && v ? v : undefined)
const oneOf = <K extends string>(v: unknown, ks: readonly K[]) => (ks.includes(v as K) ? (v as K) : undefined)
const flag = (v: unknown) => (v === true || v === "1" || v === 1 ? true : undefined)

/** /map: DMA hoặc đồng hồ đang chọn; khoảng xem số đo của đồng hồ: nút nhanh r (ngày) hoặc from–to. */
export const RANGE_PRESETS = ["1", "7", "30"] as const
export type MapRangePreset = (typeof RANGE_PRESETS)[number]
export type MapSearch = { dma?: string; meter?: string; r?: MapRangePreset; from?: string; to?: string }
export const MAP_SEARCH = (s: Record<string, unknown>): MapSearch => ({
  dma: str(s.dma),
  meter: str(s.meter),
  r: oneOf(str(s.r), RANGE_PRESETS),
  from: str(s.from),
  to: str(s.to),
})

/** /alerts: cảnh báo đang mở xem, bộ lọc danh sách. */
export type AlertsSearch = { id?: string; f?: AlertListFilter }
export const ALERT_FILTERS = ["open", "overdue", "closed", "all"] as const
export const ALERTS_SEARCH = (s: Record<string, unknown>): AlertsSearch => ({
  id: str(s.id),
  f: oneOf(s.f, ALERT_FILTERS),
})

/** /op-logs: lọc theo DMA, loại; có hiện nhật ký đã huỷ. */
export type OpLogsSearch = { dma?: string; type?: OpType; cancelled?: boolean }
const OP_TYPES = ["flushing", "shutoff", "valve", "repair", "pump_change", "construction", "other"] as const
export const OP_LOGS_SEARCH = (s: Record<string, unknown>): OpLogsSearch => ({
  dma: str(s.dma),
  type: oneOf(s.type, OP_TYPES),
  cancelled: flag(s.cancelled),
})

/** /admin: tab Vùng, Đồng hồ tổng, Người dùng, Đội hiện trường. */
export const ADMIN_TABS = ["dmas", "meters", "users", "teams"] as const
export type AdminTab = (typeof ADMIN_TABS)[number]
export type AdminSearch = { tab?: AdminTab }
export const ADMIN_SEARCH = (s: Record<string, unknown>): AdminSearch => ({ tab: oneOf(s.tab, ADMIN_TABS) })

/** /my-tasks: việc đang mở xem, đang ở form gửi kết quả. */
export type MyTasksSearch = { id?: string; form?: boolean }
export const MY_TASKS_SEARCH = (s: Record<string, unknown>): MyTasksSearch => ({ id: str(s.id), form: flag(s.form) })
