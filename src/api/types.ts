/**
 * Kiểu dữ liệu BE trả về. Mọi màn chỉ dùng các kiểu ở đây.
 * Tên trường theo BE (snake_case). Thời gian là chuỗi ISO có múi giờ, ví dụ "2026-12-21T05:10:00+07:00".
 * Ngày (không giờ) là "YYYY-MM-DD".
 * Căn cứ: 21-12/eov_leakdetect_design_5blocks-v5.html, 21-12/hop-dong-ai-app-v1.md, 21-12/tra-loi-doi-ai-ma-dinh-danh.md.
 */

export type Uuid = string
export type IsoTime = string
export type IsoDate = string

/* ---------- tài khoản ---------- */

/** operator = điều hành viên (web, làm mọi việc); field = hiện trường (điện thoại). */
export type Role = "operator" | "field"

/** Vai của người đăng nhập; system_admin = quản trị hệ thống (đội phát triển, không thuộc công ty). */
export type MeRole = Role | "system_admin"

export interface Company {
  company_id: Uuid
  name: string
}

export interface Me {
  user_id: Uuid
  email: string
  full_name: string
  role: MeRole
  team_id: Uuid | null
  team_name: string | null
  company: Company | null
}

/* ---------- vùng, đồng hồ ---------- */

/** Trạng thái DMA trên bản đồ: chỉ 3 trạng thái. */
export type DmaMapStatus = "leak" | "normal" | "insufficient"

/** Lý do AI báo DMA thiếu dữ liệu (ai.dma_status). */
export type InsufficientReason = "MISSING" | "STUCK" | "INLET_OUTLET_MISSING" | "MAPPING_CHANGED"

export interface Dma {
  dma_id: Uuid
  /** Tên hiển thị (lấy từ GIS, có thể đổi). */
  name: string
  map_status: DmaMapStatus
  insufficient_reason: InsufficientReason | null
  /** Mốc số đo mới nhất AI đã phân tích. */
  analysed_until: IsoTime | null
  meter_count: number
  open_alert_id: Uuid | null
  open_alert_no: string | null
}

/** Nước vào, ra, còn lại của một DMA, m³/h, từng khung 15 phút liền nhau kể từ `from`. */
export interface DmaBalance {
  from: IsoTime | null
  /** Vào trước, ra sau. */
  meters: { meter_code: string; name: string; sign: 1 | -1 }[]
  /** flows[k]: lưu lượng từng khung của `meters[k]`. */
  flows: (number | null)[][]
  /** Cả ba trống: khung đó thiếu số của ít nhất một đồng hồ. */
  in: (number | null)[]
  out: (number | null)[]
  net: (number | null)[]
  avg_in: number | null
  avg_out: number | null
  avg_net: number | null
}

/** Đồng hồ tổng gửi số hay không: quá 1 giờ không có số là "Mất tín hiệu" (trạng thái của app). */
export type MeterSending = "ok" | "no_data"

/** Đồng hồ thuộc DMA nào, chiều vào (+1) hay ra (−1), hiệu lực từ – đến. */
export interface MeterDmaLink {
  link_id: Uuid
  dma_id: Uuid
  dma_name: string
  sign: 1 | -1
  valid_from: IsoTime
  valid_to: IsoTime | null
}

export interface Meter {
  /** = device_key của eKMap, ví dụ "70101". */
  meter_code: string
  name: string
  monitored: boolean
  sending: MeterSending
  last_reading_at: IsoTime | null
  /** Lưu lượng thuận cuối (m³/h) và thời điểm của số đó: ba số cuối có thể khác thời điểm nhau. */
  last_q: number | null
  last_q_at: IsoTime | null
  /** Lưu lượng nghịch cuối (m³/h) và thời điểm của số đó. */
  last_q_rev: number | null
  last_q_rev_at: IsoTime | null
  /** Áp lực cuối (m) và thời điểm của số đó. */
  last_p: number | null
  last_p_at: IsoTime | null
  /** Điểm đo đầu tiên. */
  first_reading_at: IsoTime | null
  links: MeterDmaLink[]
  /** Đồng hồ đang có điểm bất thường gần nhất (để tô viền). */
  has_recent_anomaly: boolean
}

/* ---------- chuỗi phân tích (ai.series) ---------- */

export type Grain = "15m" | "night"

export interface SeriesPoint {
  /** Đầu khung 15 phút, hoặc ngày D của đêm D. */
  ts: IsoTime
  value: number | null
  normal: number | null
  lower: number | null
  upper: number | null
  /** Mức nền trước cảnh báo; chỉ có sau khi đóng "Không phát hiện rò" mà AI vẫn thấy nghi rò rỉ. */
  ref_normal: number | null
  is_anomaly: boolean
  event_code: string | null
  enough_data: boolean
  /** Ngưỡng cố định của khung giờ chứa điểm (AI); chuỗi tính từ số đo thì không có. */
  fixed_lower?: number | null
  fixed_upper?: number | null
}

export interface SeriesQuery {
  meter_code?: string
  dma_id?: Uuid
  grain: Grain
  from: IsoTime
  to: IsoTime
  quantity?: "flow" | "pressure"
}

export interface Series {
  meter_code: string | null
  dma_id: Uuid | null
  grain: Grain
  quantity: "flow" | "pressure"
  /** "ai": có kết quả phân tích (normal, lower, upper). "readings": chỉ có số đo (value). */
  source: "ai" | "readings"
  unit: "m³/h" | "m"
  /** Ngưỡng cố định (đường thứ 3 trên biểu đồ); trống khi chưa đặt. */
  fixed_lower: number | null
  fixed_upper: number | null
  points: SeriesPoint[]
  /** Khoảng có nhật ký vận hành, để tô trên biểu đồ. */
  op_log_spans: { op_log_id: Uuid; op_type: OpType; from: IsoTime; to: IsoTime }[]
  /** Sự kiện AI có đoạn trong chuỗi (điểm có event_code): loại, trạng thái, ghi chú của AI. */
  events?: SeriesEvent[]
}

export type PeriodStatus = "NORMAL" | "HIGH" | "LOW" | "INSUFFICIENT" | "EXCLUDED"

/** Kết quả AI của một khung giờ (ai.period_summary). Tên khung lấy của AI. */
export interface PeriodSummary {
  period: string
  period_name: string
  period_start: IsoTime
  period_end: IsoTime
  /** Trống: chưa đủ dữ liệu lịch sử. */
  normal: number | null
  lower: number | null
  upper: number | null
  /** Trống: thiếu số đo. */
  value: number | null
  deviation_pct: number | null
  anomaly_minutes: number
  status: PeriodStatus
  /** Chỉ có khi EXCLUDED. */
  note: string | null
}

export interface PeriodQuery {
  meter_code?: string
  dma_id?: Uuid
  /** Ngày giờ VN, "YYYY-MM-DD". */
  date: string
  /** Áp lực chỉ hỏi theo meter_code. */
  quantity: "flow" | "pressure"
}

export interface SeriesEvent {
  event_code: string
  kind: EventKind
  status: EventStatus
  started_at: IsoTime | null
  ended_at: IsoTime | null
  note: string | null
}

/** Bước gộp số đo khi vẽ biểu đồ. */

/** Một số đo gốc (bảng lịch sử). */
export interface RawReading {
  measured_at: IsoTime
  flow_fwd: number | null
  flow_rev: number | null
  pressure: number | null
}

/** Số liệu của một khoảng, tính trên số đo gốc. */
export interface ReadingStats {
  q_avg: number | null
  q_min: number | null
  q_max: number | null
  q_rev_max: number | null
  p_avg: number | null
  p_min: number | null
  p_max: number | null
  /** Lúc áp lực thấp nhất, cao nhất (nhiều lần thì lần đầu). */
  p_min_at: IsoTime | null
  p_max_at: IsoTime | null
  /** Tổng lượng nước thuận (m³). */
  volume_m3: number | null
  n: number
}

export interface RawReadingPage {
  total: number
  rows: RawReading[]
}

/** Số đo gộp theo bước (Q, P) của một đồng hồ. */
export interface Reading {
  ts: IsoTime
  q: number | null
  /** Lưu lượng ngược. */
  q_rev: number | null
  p: number | null
}

/* ---------- sự kiện nghi rò rỉ (AI) ---------- */

export type EventKind = "LEAK" | "EXPLAINED" | "DATA_ERROR"
export type EventStatus = "ONGOING" | "CLOSE_SUGGESTED" | "ENDED" | "RETRACTED"
export type EventStream = "NIGHT" | "DAY15" | "BOTH"
export type Trend = "RISING" | "STABLE" | "FALLING"
export type Confidence = "HIGH" | "MEDIUM" | "LOW"
export type SeverityReason =
  | "ABRUPT_STEP"
  | "PERSISTENT"
  | "BOTH_STREAMS"
  | "PRESSURE_DROP"
  | "AFTER_OPERATION"
  | "RECENT_REPAIR"
export type ConfidenceReason = "PARTIAL_DATA" | "OPS_LOG_OVERLAP"

export interface LeakEvent {
  event_code: string
  /** Thứ tự trong cảnh báo: "Lần 1, Lần 2…". */
  seq_no: number
  kind: EventKind
  stream: EventStream
  status: EventStatus
  started_at_est: IsoTime
  detected_at: IsoTime
  close_suggested_at: IsoTime | null
  ended_at: IsoTime | null
  retracted_at: IsoTime | null
  excess_m3h: number | null
  lost_m3: number | null
  trend: Trend | null
  urgent: boolean
  severity_reasons: SeverityReason[]
  confidence: Confidence
  confidence_reasons: ConfidenceReason[]
  /** Tên luật đã báo (từ ai.method), chỉ để hiển thị. */
  detected_by: { code: string; name: string }[]
  op_log_overlap: Uuid[]
  /** Một câu tiếng Việt của AI. */
  note: string | null
  data_basis: "FULL" | "PARTIAL"
  meter_codes: string[]
}

/* ---------- cảnh báo nghi rò rỉ (app) ---------- */

export type AlertState = "unassigned" | "assigned" | "reported" | "concluded" | "closed"

/** Nhãn đi kèm, không đổi trạng thái. */
export type AlertFlag =
  | "overdue"
  | "close_suggested"
  | "new_event"
  | "not_reduced_after_repair"
  | "insufficient_data"
  | "urgent"

/** Ưu tiên do điều hành viên đặt. */
export type Priority = "high" | "medium" | "normal"

/** 5 lý do đóng (mã theo hợp đồng AI, mục 7.5). */
export type CloseReason = "REPAIRED" | "NO_LEAK_FOUND" | "OPERATIONAL_CHANGE" | "LEGITIMATE_DEMAND" | "METER_ERROR"

export type ConclusionCode = "confirmed_leak" | "legit_demand" | "operational_change"

export type AlertListFilter = "open" | "overdue" | "closed" | "all"

export interface AlertSummary {
  alert_id: Uuid
  /** Số để hiện, ví dụ "C-2036". */
  alert_no: string
  dma_id: Uuid
  /** Tên DMA lúc mở cảnh báo. */
  dma_name: string
  state: AlertState
  flags: AlertFlag[]
  priority: Priority
  /** Thời điểm cảnh báo: không bao giờ đổi. */
  alerted_at: IsoTime
  /** Bắt đầu nghi rò rỉ: của lần mới nhất. */
  leak_started_at: IsoTime
  event_count: number
  /** Lưu lượng vượt mức của lần mới nhất; lần đó đã kết thúc thì trống. */
  latest_excess_m3h: number | null
  /** Lượng nước vượt mức (ước tính) của lần mới nhất (m³). */
  latest_lost_m3: number | null
  team_id: Uuid | null
  team_name: string | null
  due_date: IsoDate | null
  closed_at: IsoTime | null
  close_reason: CloseReason | null
  /** Gửi lại khi sửa: BE báo 409 "alert_updated" nếu người khác vừa sửa. */
  updated_at: IsoTime
}

export type FieldResult = "fixed" | "leak_not_fixed" | "no_leak"

export interface FieldReport {
  report_id: Uuid
  alert_id: Uuid
  submitted_at: IsoTime
  submitted_by: string
  team_name: string
  result: FieldResult
  /** Hạng mục (mã HMC), khi có rò. */
  item_code: string | null
  /** Nguyên nhân (mã NNC), khi có rò. */
  cause_code: string | null
  diameter_mm: number | null
  material: string | null
  loss_lpm: number | null
  started_at: IsoTime | null
  ended_at: IsoTime | null
  note: string
  photos: { url: string }[]
  /** Khoá sau khi điều hành viên lưu kết luận. */
  locked: boolean
}

export interface Conclusion {
  code: ConclusionCode
  note: string
  saved_at: IsoTime
  saved_by: string
}

export interface Closure {
  reason: CloseReason
  note: string
  closed_at: IsoTime
  closed_by: string
  /** Đóng khi AI vẫn thấy nghi rò rỉ (đã xác nhận thêm). */
  closed_while_ai_open: boolean
}

export interface HistoryEntry {
  at: IsoTime
  /** Câu đã viết sẵn bằng tiếng Việt. */
  text: string
  /** true: do hệ thống ghi (AI, việc nền); false: do người. */
  system: boolean
  by: string | null
}

export interface AlertDetail extends AlertSummary {
  events: LeakEvent[]
  /** Đồng hồ của DMA, kèm chiều vào/ra. */
  meters: { meter_code: string; name: string; sign: 1 | -1 }[]
  /** Nhật ký vận hành trùng giờ với các lần nghi rò rỉ. */
  op_logs: OpLog[]
  field_reports: FieldReport[]
  conclusion: Conclusion | null
  closure: Closure | null
  history: HistoryEntry[]
}

export interface AssignInput {
  team_id: Uuid
  due_date: IsoDate
  updated_at: IsoTime
}

export interface PriorityInput {
  priority: Priority
  updated_at: IsoTime
}

export interface ConclusionInput {
  code: ConclusionCode
  note: string
  updated_at: IsoTime
}

export interface CloseInput {
  reason: CloseReason
  note: string
  /** Bắt buộc true khi AI vẫn thấy nghi rò rỉ. */
  confirm_ai_open: boolean
  updated_at: IsoTime
}

export interface FieldReportInput {
  result: FieldResult
  item_code: string | null
  cause_code: string | null
  diameter_mm: number | null
  material: string | null
  loss_lpm: number | null
  started_at: IsoTime | null
  ended_at: IsoTime | null
  note: string
  photos: File[]
}

/** `client_ref`: mã của lần gửi, gửi lại khi mất sóng không tạo bản thứ hai. */
export interface FieldReportCreate extends FieldReportInput {
  client_ref: Uuid
}

export interface FieldReportUpdate extends FieldReportInput {
  remove_photo_urls: string[]
}

/** Việc của đội hiện trường (Việc của tôi). */
export interface Task {
  alert: AlertSummary
  events: LeakEvent[]
  meters: { meter_code: string; name: string; sign: 1 | -1 }[]
  my_report: FieldReport | null
  /** Còn phải làm (chưa gửi kết quả, chưa đóng). */
  active: boolean
}

/* ---------- nhật ký vận hành ---------- */

export type OpType = "flushing" | "shutoff" | "valve" | "repair" | "pump_change" | "construction" | "other"

export interface OpLog {
  op_log_id: Uuid
  op_type: OpType
  start_at: IsoTime
  /** Bắt buộc, có thể là giờ dự kiến. */
  end_at: IsoTime
  dmas: { dma_id: Uuid; name: string }[]
  meter_codes: string[]
  note: string
  recorded_by: string
  recorded_at: IsoTime
  version: number
  cancelled: boolean
  cancel_reason: string | null
  cancelled_at: IsoTime | null
  /** Trùng cảnh báo đã đóng thì khoá, không sửa, không huỷ. */
  locked: boolean
  /** Cảnh báo có lần nghi rò rỉ trùng giờ. */
  overlap_alerts: { alert_id: Uuid; alert_no: string }[]
}

export interface OpLogInput {
  op_type: OpType
  start_at: IsoTime
  end_at: IsoTime
  dma_ids: Uuid[]
  meter_codes: string[]
  note: string
}

/** `version`: bản đang có; người khác vừa sửa thì BE báo 409 "op_log_updated". */
export interface OpLogUpdate extends OpLogInput {
  version: number
}

export interface OpLogQuery {
  include_cancelled?: boolean
  dma_id?: Uuid
  op_type?: OpType
}

/* ---------- quản trị ---------- */

export interface User {
  user_id: Uuid
  email: string
  full_name: string
  role: Role
  team_id: Uuid | null
  team_name: string | null
  active: boolean
  last_login_at: IsoTime | null
}

export interface UserInput {
  email: string
  full_name: string
  role: Role
  team_id: Uuid | null
  /** Chỉ khi tạo mới hoặc đặt lại. */
  password?: string
}

export interface Team {
  team_id: Uuid
  name: string
  member_ids: Uuid[]
  /** Số việc đang làm (Đã giao, chưa có kết quả). */
  open_task_count: number
  done_count: number
  overdue_count: number
}

/* ---------- tổng quan ---------- */

export interface Overview {
  alerts: {
    open: number
    unassigned: number
    assigned: number
    close_suggested: number
    overdue: number
    closed: number
  }
  dmas: { total: number; leak: number; insufficient: number; normal: number }
  meters: { total: number; sending: number; leak: number; no_data: number; with_open_alert: number }
  /** Theo tháng: số cảnh báo mở và đóng. month = "YYYY-MM". */
  by_month: { month: string; opened: number; closed: number }[]
  /** "Phân tích tới hh:mm". */
  analysed_until: IsoTime | null
}

/** Lưu lượng ban đêm (m³/h) của một DMA; `nights` xếp cũ trước, cuối là đêm `night`; `lower`–`upper` = khoảng bình thường của đêm đó (AI). */
export interface DmaNight {
  dma_id: Uuid
  name: string
  nights: (number | null)[]
  lower: number | null
  upper: number | null
}
export interface DmaNights {
  night: string | null
  dmas: DmaNight[]
}

/** Từng ngày của một DMA, cũ trước, cuối là ngày `day`: số phút AI đánh dấu bất thường, số phút không có lưu lượng.
 * null: chưa có khoảng bình thường để đánh giá; chưa có số đo, chưa gắn đồng hồ. */
export interface DmaDays {
  dma_id: Uuid
  name: string
  abnormal: (number | null)[]
  missing: (number | null)[]
}
export interface NetworkDmaDays {
  day: string | null
  dmas: DmaDays[]
}

/** Áp lực từng ngày của một đồng hồ: thấp nhất (m), số phút thấp hơn khoảng bình thường.
 * `lowest_at`, `lower`, `upper`: lúc áp lực thấp nhất của ngày cuối và khoảng bình thường lúc đó. */
export interface MeterPressureDays {
  meter_code: string
  name: string
  lowest: (number | null)[]
  below: (number | null)[]
  lowest_at: IsoTime | null
  lower: number | null
  upper: number | null
}
export interface NetworkPressureDays {
  day: string | null
  meters: MeterPressureDays[]
}

/* ---------- thông báo ---------- */

export type NotificationKind =
  | "new_alert"
  | "leak_event_n"
  | "leak_resumed"
  | "event_retracted"
  | "not_reduced_after_repair"
  | "close_suggested"
  | "urgent"
  | "priority_high"
  | "field_report"
  | "assigned"
  | "reassigned"
  | "due_changed"
  | "task_cancelled"
  | "overdue"

export interface AppNotification {
  notification_id: Uuid
  kind: NotificationKind
  /** Câu đã viết sẵn, ví dụ "Nghi rò rỉ lần 2: DMA 44.1". */
  text: string
  alert_id: Uuid | null
  created_at: IsoTime
  read: boolean
}

/* ---------- bản đồ ---------- */

/** Ranh DMA, vị trí đồng hồ: GET /map/geo. bbox = [[vĩ nhỏ, kinh nhỏ], [vĩ lớn, kinh lớn]]; null khi chưa có hình. */
export interface MapGeo {
  center: [number, number]
  bbox: [[number, number], [number, number]] | null
  dmas: { dma_id: Uuid; name: string; geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon }[]
  meters: { meter_code: string; name: string; lat: number; lon: number }[]
}

/* ---------- quản trị hệ thống ---------- */

export interface EkmapParam {
  /** Tên kênh trên eKMap; `alt` là tên khác của kênh đó ở vài đồng hồ. */
  key: string
  alt?: string[]
  factor: number
}

export interface SysCompany {
  company_id: Uuid
  code: string
  name: string
  alert_prefix: string
  ekmap_base_url: string
  ekmap_project_id: string | null
  ekmap_api_key_env: string | null
  ekmap_params: Record<string, EkmapParam | null>
  ekmap_time_is_local: boolean
  is_active: boolean
  user_count: number
  ekmap_key_present: boolean
}

export type SysCompanyInput = Omit<SysCompany, "company_id" | "user_count" | "ekmap_key_present">

export interface SysUser {
  user_id: Uuid
  company_id: Uuid
  email: string
  full_name: string
  role: Role
  is_active: boolean
  last_login_at: IsoTime | null
}

export interface SysUserInput {
  email: string
  full_name: string
  role: Role
  password: string
}
