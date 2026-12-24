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
  MeRole,
  MeterSending,
  NotificationKind,
  OpType,
  PeriodStatus,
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

/** Trạng thái vùng DMA, đúng 3. */
export const DMA_STATUS: Record<DmaMapStatus, Lc> = {
  leak: { label: "Nghi rò rỉ", color: "var(--red)" },
  normal: { label: "Bình thường", color: "var(--ok)" },
  insufficient: { label: "Thiếu dữ liệu", color: "var(--off)" },
}

/** Trạng thái đồng hồ tổng, đúng 3: mất tín hiệu; không thì theo vùng đang nghi rò rỉ; còn lại bình thường. */
export type MeterStatus = MeterSending | "leak"
export const METER_STATUS: Record<MeterStatus, Lc> = {
  leak: { label: "Nghi rò rỉ", color: "var(--red)" },
  ok: { label: "Bình thường", color: "var(--ok)" },
  no_data: { label: "Mất tín hiệu", color: "var(--ochre)" },
}

/** Chiều của đồng hồ với một DMA. */
export const SIGN: Record<1 | -1, Lc> = {
  1: { label: "Vào", color: "var(--acc)" },
  [-1]: { label: "Ra", color: "var(--violet)" },
}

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
  urgent: { label: "Khẩn cấp", color: "var(--red)" },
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
  NO_LEAK_FOUND: "Không phát hiện rò rỉ",
  OPERATIONAL_CHANGE: "Thay đổi vận hành",
  LEGITIMATE_DEMAND: "Nhu cầu dùng nước hợp lệ",
  METER_ERROR: "Lỗi số đo",
}

export const CLOSE_REASON_COLOR: Record<CloseReason, string> = {
  REPAIRED: "var(--ok)",
  NO_LEAK_FOUND: "var(--pipe)",
  OPERATIONAL_CHANGE: "var(--violet)",
  LEGITIMATE_DEMAND: "var(--acc)",
  METER_ERROR: "var(--gap)",
}

export const CONCLUSION: Record<ConclusionCode, string> = {
  confirmed_leak: "Xác nhận rò rỉ",
  legit_demand: "Nhu cầu hợp lệ",
  operational_change: "Thay đổi vận hành",
}

/** Sự kiện nghi rò rỉ (AI): tình trạng của một "Lần N". */
export const EVENT_STATUS: Record<EventStatus, Lc> = {
  ONGOING: { label: "Đang diễn ra", color: "var(--leak)" },
  CLOSE_SUGGESTED: { label: "Đề xuất đóng", color: "var(--ok)" },
  ENDED: { label: "Đã kết thúc", color: "var(--gap)" },
  RETRACTED: { label: "Đã rút lại", color: "var(--gap)" },
}

export const EVENT_KIND: Record<EventKind, string> = {
  LEAK: "Nghi rò rỉ",
  EXPLAINED: "Đã rõ nguyên nhân",
  DATA_ERROR: "Lỗi số đo",
}

export const TREND: Record<Trend, string> = { RISING: "Đang tăng", STABLE: "Ổn định", FALLING: "Đang giảm" }

/** Số liệu của một lần nghi rò rỉ. */
export const EVENT_NUMBER = {
  excess: "Lưu lượng vượt mức",
  trend: "Xu hướng",
} as const

/** Nhãn của khối "Các lần nghi rò rỉ". */
export const EVENT_ROW = {
  started: "Bắt đầu nghi rò rỉ",
  detected: "Thời điểm cảnh báo",
  closeSuggested: "Đề xuất đóng",
  ended: "Kết thúc",
  retracted: "Rút lại",
  signs: "Dấu hiệu",
  confidence: "Độ tin cậy",
  trend: "Xu hướng",
} as const

export const CONFIDENCE: Record<Confidence, Lc> = {
  HIGH: { label: "Cao", color: "var(--pipe)" },
  MEDIUM: { label: "Trung bình", color: "var(--gap)" },
  LOW: { label: "Thấp", color: "var(--ochre)" },
}

export const SEVERITY_REASON: Record<SeverityReason, string> = {
  ABRUPT_STEP: "Tăng đột ngột",
  PERSISTENT: "Kéo dài nhiều đêm",
  BOTH_STREAMS: "Cả lưu lượng ban đêm và lưu lượng 15 phút đều thấy",
  PRESSURE_DROP: "Áp lực giảm cùng lúc",
  AFTER_OPERATION: "Bắt đầu cùng lúc với một thao tác nhưng không trở về bình thường",
  RECENT_REPAIR: "DMA vừa sửa gần đây",
}

export const CONFIDENCE_REASON: Record<ConfidenceReason, string> = {
  PARTIAL_DATA: "Thiếu dữ liệu trong thời gian nghi rò rỉ",
  OPS_LOG_OVERLAP: "Trùng giờ với nhật ký vận hành",
}

/** Kết quả hiện trường. */
export const FIELD_RESULT: Record<FieldResult, string> = {
  fixed: "Có rò rỉ, đã sửa xong",
  leak_not_fixed: "Có rò rỉ, chưa sửa xong",
  no_leak: "Không phát hiện rò rỉ",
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
  leak_event_n: "Nghi rò rỉ lần N",
  leak_resumed: "Nghi rò rỉ trở lại",
  event_retracted: "Đã rút lại",
  not_reduced_after_repair: "Chưa giảm sau sửa",
  close_suggested: "Đề xuất đóng",
  urgent: "Khẩn cấp",
  priority_high: "Ưu tiên tăng lên Cao",
  field_report: "Hiện trường gửi kết quả",
  assigned: "Được giao",
  reassigned: "Giao lại",
  due_changed: "Đổi hạn",
  task_cancelled: "Huỷ việc",
  overdue: "Quá hạn",
}

/** Trạng thái của một khung giờ (AI). INSUFFICIENT mà không có số thì PERIOD_INSUFFICIENT; có số nhưng chưa có mức bình thường thì để "--". Lớp tag trong demo.css. */
export const PERIOD_STATUS: Record<Exclude<PeriodStatus, "INSUFFICIENT">, { label: string; tag: string }> = {
  NORMAL: { label: "Bình thường", tag: "t-line" },
  HIGH: { label: "Cao", tag: "t-burst" },
  LOW: { label: "Thấp", tag: "t-info" },
  EXCLUDED: { label: "Không đánh giá", tag: "t-gap" },
}
export const PERIOD_INSUFFICIENT = "Thiếu dữ liệu"

/** Màn Tổng quan: khối nhiều DMA, nhiều đồng hồ tổng. */
export const NETWORK = {
  nights: "Lưu lượng ban đêm các DMA",
  night: "Đêm gần nhất",
  over: "Thực tế vượt mức",
  recent: "Lưu lượng 14 đêm gần nhất",
  days: "Thời gian bất thường các DMA",
  pressures: "Áp lực các đồng hồ tổng",
  day: "Ngày gần nhất",
  recentDays: "14 ngày gần nhất",
  abnormal: "Thời gian bất thường",
  missing: "Thời gian thiếu dữ liệu",
  lowest: "Áp lực thấp nhất",
  below: "Thời gian thấp hơn mức",
} as const

/** Nút chọn nhanh khoảng xem. */
export const RANGE_LABEL = { "1": "24 giờ", "7": "7 ngày", "30": "30 ngày" } as const

/** Bảng khung giờ. */
export const PERIOD_HEAD = {
  title: { flow: "Lưu lượng theo khung giờ", pressure: "Áp lực theo khung giờ" },
  period: "Khung giờ",
  deviation: "Chênh lệch",
  anomaly: "Thời gian bất thường",
} as const

/** Số đi kèm biểu đồ lưu lượng của một cảnh báo. */
export const CHART_STAT = { at: "Lưu lượng lúc", normalThen: "Mức bình thường lúc đó" } as const

/** Tên biểu đồ ở khung DMA, tab Phân tích lưu lượng (màn Bản đồ). */
export const DMA_CHART = { flow: "Lưu lượng trong vùng", night: "Lưu lượng đêm trong vùng" } as const

/** Biểu đồ vào, ra, còn lại ở khung DMA, tab Đồng hồ (màn Bản đồ). */
export const BALANCE = { title: "Cân bằng nước vào ra", net: "Còn lại" } as const

/** Các biểu đồ thêm ở khung DMA, khung đồng hồ (màn Bản đồ). */
export const PANEL_CHART = {
  heat: { flow: "Lưu lượng từng giờ", pressure: "Áp lực từng giờ" },
  daily: (u: string) => `Lưu lượng trung bình mỗi ${u}`,
  hourly: { flow: "Lưu lượng theo giờ trong ngày", pressure: "Áp lực theo giờ trong ngày" },
  night: "Ban đêm so với cả ngày và mức bình thường",
  nightOver: "Ban đêm so với mức bình thường",
  nightShare: "Ban đêm so với cả ngày",
  abnormal: (u: string) => `Thời gian bất thường mỗi ${u}`,
  over: (u: string) => `Lưu lượng so với mức bình thường mỗi ${u}`,
  pressureDaily: (u: string) => `Áp lực thấp nhất và cao nhất mỗi ${u}`,
  pressureSpread: "Phân bố áp lực",
  pressureFlow: "Áp lực theo lưu lượng",
  lowest: (u: string) => `Áp lực thấp nhất mỗi ${u} của các đồng hồ`,
  coverage: "Tỷ lệ đầy đủ dữ liệu đồng hồ",
  frames: (u: string) => `Thời điểm có dữ liệu trong ${u}`,
  weekday: "Ngày thường",
  weekend: "Cuối tuần",
  mean: "Trung bình",
  max: "Cao nhất",
  min: "Thấp nhất",
} as const

/** Chú giải biểu đồ (dùng chung cho mọi biểu đồ chuỗi phân tích). */
export const CHART_LEGEND = {
  value: "Lưu lượng thực tế",
  inflow: "Lưu lượng",
  night: "Lưu lượng ban đêm",
  pressure: "Áp lực thực tế",
  normal: "Mức bình thường",
  band: "Khoảng bình thường",
  below: "Thấp hơn khoảng bình thường",
  above: "Cao hơn khoảng bình thường",
  fixed: "Ngưỡng cố định",
  anomaly: "Điểm bất thường",
  gap: "Thiếu dữ liệu",
  event: "Thời gian nghi rò rỉ",
  op: "Nhật ký vận hành",
} as const
