/**
 * Nhãn tiếng Việt và màu của các mã. Giao diện chỉ lấy nhãn ở đây, không tự đặt.
 * Căn cứ: thiết kế 21/12 (eov_leakdetect_design_5blocks-v5.html, Phần 0, 2, 7), hợp đồng AI mục 7, demo 17/12.
 * Màu là biến CSS trong styles/demo.css.
 */

import type {
  AlertFlag,
  AlertListFilter,
  AlertState,
  CloseReason,
  ConclusionCode,
  Confidence,
  ConfidenceReason,
  DmaMapStatus,
  EventKind,
  EventStatus,
  FieldResult,
  InsufficientReason,
  MeRole,
  MeterSending,
  NotificationKind,
  OpType,
  Priority,
  SeverityReason,
  Trend,
} from "@/api/types"

type Lc = { label: string; color: string }

export const ROLE: Record<MeRole, string> = {
  operator: "Điều hành viên",
  field: "Hiện trường",
  system_admin: "Quản trị hệ thống",
}

/** Trạng thái DMA trên bản đồ. */
export const DMA_STATUS: Record<DmaMapStatus, Lc> = {
  leak: { label: "Nghi rò", color: "var(--leak)" },
  normal: { label: "Bình thường", color: "var(--ok)" },
  insufficient: { label: "Thiếu dữ liệu", color: "var(--gap)" },
}

export const INSUFFICIENT_REASON: Record<InsufficientReason, string> = {
  MISSING: "Thiếu số đo",
  STUCK: "Đứng số",
  INLET_OUTLET_MISSING: "Thiếu đồng hồ vào, ra",
  MAPPING_CHANGED: "Đổi đồng hồ của DMA",
}

export const METER_SENDING: Record<MeterSending, Lc> = {
  ok: { label: "Đang gửi", color: "var(--ok)" },
  no_data: { label: "Không gửi số", color: "var(--red)" },
}

/** Chiều của đồng hồ với một DMA. */
export const signLabel = (sign: 1 | -1) => (sign === 1 ? "Vào" : "Ra")

/** Trạng thái cảnh báo (người quyết). */
export const ALERT_STATE: Record<AlertState, Lc> = {
  unassigned: { label: "Chưa giao", color: "var(--leak)" },
  assigned: { label: "Đã giao", color: "var(--acc)" },
  reported: { label: "Đã có kết quả", color: "var(--violet)" },
  concluded: { label: "Đã kết luận", color: "var(--pipe)" },
  closed: { label: "Đã đóng", color: "var(--gap)" },
}

/** Nhãn đi kèm cảnh báo (không đổi trạng thái). */
export const ALERT_FLAG: Record<AlertFlag, Lc> = {
  urgent: { label: "Cần xử lý gấp", color: "var(--red)" },
  overdue: { label: "Quá hạn", color: "var(--red)" },
  new_event: { label: "Có lần mới", color: "var(--leak)" },
  not_reduced_after_repair: { label: "Chưa giảm sau sửa", color: "var(--leak)" },
  close_suggested: { label: "Đề xuất đóng", color: "var(--ok)" },
  insufficient_data: { label: "Thiếu dữ liệu", color: "var(--gap)" },
}

export const ALERT_FILTER: Record<AlertListFilter, string> = {
  open: "Đang mở",
  overdue: "Quá hạn",
  closed: "Đã đóng",
  all: "Tất cả",
}

/** Ưu tiên: điều hành viên đặt. Lớp tag trong demo.css. */
export const PRIORITY: Record<Priority, { label: string; tag: string }> = {
  high: { label: "Cao", tag: "t-burst" },
  medium: { label: "Trung bình", tag: "t-leak" },
  normal: { label: "Bình thường", tag: "t-line" },
}

export const CLOSE_REASON: Record<CloseReason, string> = {
  REPAIRED: "Đã sửa xong",
  NO_LEAK_FOUND: "Không phát hiện rò",
  OPERATIONAL_CHANGE: "Thay đổi vận hành",
  LEGITIMATE_DEMAND: "Nhu cầu dùng nước hợp lệ",
  METER_ERROR: "Số đo lỗi",
}

export const CLOSE_REASON_COLOR: Record<CloseReason, string> = {
  REPAIRED: "var(--ok)",
  NO_LEAK_FOUND: "var(--pipe)",
  OPERATIONAL_CHANGE: "var(--violet)",
  LEGITIMATE_DEMAND: "var(--acc)",
  METER_ERROR: "var(--gap)",
}

export const CONCLUSION: Record<ConclusionCode, string> = {
  confirmed_leak: "Rò xác nhận",
  legit_demand: "Nhu cầu hợp lệ",
  operational_change: "Thay đổi vận hành",
}

/** Sự kiện nghi rò (AI): tình trạng của một "Lần N". */
export const EVENT_STATUS: Record<EventStatus, Lc> = {
  ONGOING: { label: "Đang diễn ra", color: "var(--leak)" },
  CLOSE_SUGGESTED: { label: "Đề xuất đóng", color: "var(--ok)" },
  ENDED: { label: "Đã kết thúc", color: "var(--gap)" },
  RETRACTED: { label: "Đã rút lại", color: "var(--gap)" },
}

export const EVENT_KIND: Record<EventKind, string> = {
  LEAK: "Nghi rò",
  EXPLAINED: "Đã giải thích",
  DATA_ERROR: "Lỗi số đo",
}

export const TREND: Record<Trend, string> = { RISING: "Đang tăng", STABLE: "Ổn định", FALLING: "Đang giảm" }

export const CONFIDENCE: Record<Confidence, string> = { HIGH: "Cao", MEDIUM: "Trung bình", LOW: "Thấp" }

export const SEVERITY_REASON: Record<SeverityReason, string> = {
  ABRUPT_STEP: "Tăng đột ngột",
  PERSISTENT: "Kéo dài nhiều đêm",
  BOTH_STREAMS: "Cả luồng đêm và luồng 15 phút đều thấy",
  PRESSURE_DROP: "Áp lực giảm cùng lúc",
  AFTER_OPERATION: "Bắt đầu cùng lúc với một thao tác nhưng không trở về bình thường",
  RECENT_REPAIR: "DMA vừa sửa gần đây",
}

export const CONFIDENCE_REASON: Record<ConfidenceReason, string> = {
  PARTIAL_DATA: "Thiếu số trong khoảng của sự kiện",
  OPS_LOG_OVERLAP: "Trùng giờ với nhật ký vận hành",
}

/** Kết quả hiện trường. */
export const FIELD_RESULT: Record<FieldResult, string> = {
  fixed: "Có rò, đã sửa xong",
  leak_not_fixed: "Có rò, chưa sửa xong",
  no_leak: "Không phát hiện rò",
}

/** Hạng mục (mã của phần mềm công việc Huewaco, theo demo). */
export const FIELD_ITEM: Record<string, string> = {
  OCC1: "Ống chính cấp 1",
  OCC2: "Ống chính cấp 2",
  OCC13: "Ống chính cấp 3",
  ONHANH: "Ống nhánh",
  PKIEN: "Phụ kiện",
  OTT: "Ống truyền tải",
  HONGVAN: "Van",
}

/** Nguyên nhân (theo demo). */
export const FIELD_CAUSE: Record<string, string> = {
  XED: "Xe cơ giới làm bể",
  NUTO: "Nứt ống",
  TRO_NC: "Tác động bên ngoài",
  PKKCL: "Phụ kiện kém chất lượng",
  DVTCD: "Đơn vị thi công đào bể",
  KHD: "Dân đào bể",
  MHN: "Hỏng mối hàn nhiệt",
  CRC: "Chảy rắc co đồng hồ",
  OKCL: "Ống kém chất lượng",
  CVK: "Chảy van góc",
  BNIT: "Bể nịt",
  KTLDAT: "Lỗi lắp đặt",
  DLD: "Khác",
}

export const MATERIALS = ["HDPE", "PVC", "Đồng", "Gang", "Thép", "SP"] as const

export const OP_TYPE: Record<OpType, Lc> = {
  flushing: { label: "Súc xả", color: "var(--pipe)" },
  shutoff: { label: "Cắt nước", color: "var(--red)" },
  valve: { label: "Đóng mở van", color: "var(--violet)" },
  repair: { label: "Sửa ống", color: "var(--leak)" },
  pump_change: { label: "Đổi bơm", color: "var(--acc)" },
  construction: { label: "Thi công", color: "var(--ochre)" },
  other: { label: "Khác", color: "var(--gap)" },
}

export const NOTIFICATION_KIND: Record<NotificationKind, string> = {
  new_alert: "Cảnh báo mới",
  leak_event_n: "Nghi rò lần N",
  leak_resumed: "Nghi rò trở lại",
  not_reduced_after_repair: "Chưa giảm sau sửa",
  close_suggested: "Đề xuất đóng",
  urgent: "Cần xử lý gấp",
  priority_high: "Ưu tiên tăng lên Cao",
  field_report: "Hiện trường gửi kết quả",
  assigned: "Được giao",
  reassigned: "Giao lại",
  due_changed: "Đổi hạn",
  task_cancelled: "Huỷ việc",
  overdue: "Quá hạn",
}

/** Chú giải biểu đồ (dùng chung cho mọi biểu đồ chuỗi phân tích). */
export const CHART_LEGEND = {
  value: "Số đo",
  night: "Lưu lượng đêm",
  normal: "Mức bình thường",
  band: "Dải bình thường",
  fixed: "Ngưỡng cố định",
  anomaly: "Bất thường",
  gap: "Thiếu dữ liệu",
  event: "Thời gian nghi rò",
  op: "Nhật ký vận hành",
} as const
