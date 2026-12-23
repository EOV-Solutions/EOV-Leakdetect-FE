/** Các màn, tên trên giao diện, biểu tượng, menu theo vai. Đường dẫn theo 01-Thuat-ngu (15/12). */

import type { MeRole } from "@/api/types"
import type { IconName } from "@/components/Icon"

export type ScreenPath = "/map" | "/alerts" | "/overview" | "/op-logs" | "/admin" | "/my-tasks" | "/system"

export const SCREENS: Record<ScreenPath, { title: string; icon: IconName }> = {
  "/map": { title: "Bản đồ", icon: "map" },
  "/alerts": { title: "Cảnh báo", icon: "alert" },
  "/overview": { title: "Tổng quan", icon: "overview" },
  "/op-logs": { title: "Nhật ký vận hành", icon: "opLog" },
  "/admin": { title: "Quản trị", icon: "admin" },
  "/my-tasks": { title: "Việc của tôi", icon: "jobs" },
  "/system": { title: "Quản trị hệ thống", icon: "admin" },
}

/** Menu web của điều hành viên (theo nhóm, như demo). */
export const OPERATOR_NAV: { group: string; items: ScreenPath[] }[] = [
  { group: "Giám sát", items: ["/overview", "/map", "/alerts"] },
  { group: "Dữ liệu", items: ["/op-logs"] },
  { group: "Hệ thống", items: ["/admin"] },
]

/** Thanh dưới của điện thoại (hiện trường). */
export const FIELD_NAV: ScreenPath[] = ["/my-tasks", "/map"]

export const ALLOWED: Record<MeRole, ScreenPath[]> = {
  operator: ["/overview", "/map", "/alerts", "/op-logs", "/admin"],
  field: FIELD_NAV,
  system_admin: ["/system"],
}
