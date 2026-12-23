/** Tham số trên đường dẫn của từng màn (?dma=…&tab=…). Giá trị lạ thì bỏ. */

import type { AlertListFilter, OpType } from "@/api/types"

const str = (v: unknown) => (typeof v === "number" ? String(v) : typeof v === "string" && v ? v : undefined)
const oneOf = <K extends string>(v: unknown, ks: readonly K[]) => (ks.includes(v as K) ? (v as K) : undefined)
const flag = (v: unknown) => (v === true || v === "1" || v === 1 ? true : undefined)

/** /map: DMA hoặc đồng hồ đang chọn; khoảng xem số đo: nút nhanh r (ngày) hoặc from–to; tab của khung đồng hồ;
 * at = biểu đồ cần cuộn tới khi mở (dùng một lần). */
export const RANGE_PRESETS = ["1", "7", "30"] as const
export type MapRangePreset = (typeof RANGE_PRESETS)[number]
export const METER_TABS = ["info", "an"] as const
export type MeterTab = (typeof METER_TABS)[number]
export type MapSearch = {
  dma?: string
  meter?: string
  r?: MapRangePreset
  from?: string
  to?: string
  tab?: MeterTab
  at?: "pressure"
}
export const MAP_SEARCH = (s: Record<string, unknown>): MapSearch => ({
  dma: str(s.dma),
  meter: str(s.meter),
  r: oneOf(str(s.r), RANGE_PRESETS),
  from: str(s.from),
  to: str(s.to),
  tab: oneOf(s.tab, METER_TABS),
  at: oneOf(s.at, ["pressure"]),
})

/** /overview: khoảng xem (ngày); biểu đồ đồng hồ tổng đang vẽ áp lực (mặc định) hay lưu lượng;
 * v = bảng màu hay đường; d, m = các DMA, đồng hồ đang vẽ đường, cách nhau dấu phẩy (chỗ trống là màu đang rỗi). */
export const OVERVIEW_VIEWS = ["heat", "line"] as const
export type OverviewView = (typeof OVERVIEW_VIEWS)[number]
export type OverviewSearch = { r?: MapRangePreset; q?: "flow"; v?: OverviewView; d?: string; m?: string }
export const OVERVIEW_SEARCH = (s: Record<string, unknown>): OverviewSearch => ({
  r: oneOf(str(s.r), RANGE_PRESETS),
  q: oneOf(s.q, ["flow"]),
  v: oneOf(s.v, OVERVIEW_VIEWS),
  d: str(s.d),
  m: str(s.m),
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
