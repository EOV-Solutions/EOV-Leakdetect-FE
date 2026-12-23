/** Cách viết số, ngày giờ (giờ VN). Đầu vào là chuỗi ISO từ BE. */

const TZ = "Asia/Ho_Chi_Minh"
const nf1 = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const nf2 = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const nf0 = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 })

/** 1 chữ số thập phân, dấu phẩy: lượng nước (m³) 241,3. Trống → "--". */
export const f1 = (v: number | null | undefined) => (v == null ? "--" : nf1.format(v))
/** 2 chữ số thập phân: mọi lưu lượng (m³/h) và áp lực (m), khớp số AI đã làm tròn (chốt 22/12): 5,50. */
export const f2 = (v: number | null | undefined) => (v == null ? "--" : nf2.format(v))
export const f0 = (v: number | null | undefined) => (v == null ? "--" : nf0.format(v))
/** Lưu lượng có dấu: +6,40 / −1,25. */
export const fSigned = (v: number | null | undefined) =>
  v == null ? "--" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf2.format(Math.abs(v))}`

/** Làm tròn 2 chữ số như khi hiện, để tính độ lệch khớp với số trên màn hình. */
export const round2 = (v: number) => (Math.sign(v) * Math.round(Number(`${Math.abs(v)}e2`))) / 100 || 0

function parts(iso: string) {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso))
  const g = (k: string) => p.find((x) => x.type === k)?.value ?? ""
  return { y: g("year"), m: g("month"), d: g("day"), h: g("hour") === "24" ? "00" : g("hour"), mi: g("minute") }
}

/** "15/12 05:10" */
export const fDateTime = (iso: string | null | undefined) => {
  if (!iso) return "--"
  const x = parts(iso)
  return `${x.d}/${x.m} ${x.h}:${x.mi}`
}
/** "15/12/2026 05:10" */
export const fDateTimeY = (iso: string | null | undefined) => {
  if (!iso) return "--"
  const x = parts(iso)
  return `${x.d}/${x.m}/${x.y} ${x.h}:${x.mi}`
}
/** "15/12/2026" */
export const fDateY = (iso: string | null | undefined) => {
  if (!iso) return "--"
  const x = parts(iso)
  return `${x.d}/${x.m}/${x.y}`
}
/** "15/12" (nhận cả "YYYY-MM-DD") */
export const fDate = (iso: string | null | undefined) => {
  if (!iso) return "--"
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
  const x = parts(iso)
  return `${x.d}/${x.m}`
}
/** "05:10" */
export const fTime = (iso: string | null | undefined) => {
  if (!iso) return "--"
  const x = parts(iso)
  return `${x.h}:${x.mi}`
}

/** "05:10 15/12" */
export const fTimeDate = (iso: string | null | undefined) => (iso ? `${fTime(iso)} ${fDate(iso)}` : "--")

/** Giá trị cho DateTimeInput và ngược lại (giờ VN). */
export const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return ""
  const x = parts(iso)
  return `${x.y}-${x.m}-${x.d}T${x.h}:${x.mi}`
}
export const fromLocalInput = (v: string) => (v ? `${v}:00+07:00` : "")

/** Phần trăm có dấu, 1 chữ số thập phân: +44,3%, −10,0%, 0,0%. */
export const fPct = (v: number | null | undefined) => {
  if (v == null) return "--"
  const n = Math.round(v * 10) / 10
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${nf1.format(Math.abs(n))}%`
}

/** Số phút: "45 phút", "3 giờ 15 phút"; chật thì chỉ xuống dòng giữa giờ và phút. */
export const fMinutes = (mi: number) =>
  mi < 60 ? `${mi}\u00a0phút` : `${Math.floor(mi / 60)}\u00a0giờ${mi % 60 ? ` ${mi % 60}\u00a0phút` : ""}`

/** Khoảng thời gian: "2 giờ 30 phút", "3 ngày 4 giờ". */
export function fDuration(fromIso: string, toIso: string) {
  const mi = Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60e3))
  if (mi >= 1440) {
    const h = Math.floor((mi % 1440) / 60)
    return `${Math.floor(mi / 1440)} ngày${h ? ` ${h} giờ` : ""}`
  }
  if (mi >= 60) return `${Math.floor(mi / 60)} giờ${mi % 60 ? ` ${mi % 60} phút` : ""}`
  return `${mi} phút`
}

/** ISO cách đây n giờ / n ngày tính từ `from` (mặc định bây giờ). */
export const hoursAgo = (n: number, from = Date.now()) => new Date(from - n * 3600e3).toISOString()
export const daysAgo = (n: number, from = Date.now()) => new Date(from - n * 86400e3).toISOString()
