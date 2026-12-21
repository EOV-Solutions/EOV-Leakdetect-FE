/** Cách viết số, ngày giờ (giờ VN). Đầu vào là chuỗi ISO từ BE. */

const TZ = "Asia/Ho_Chi_Minh"
const nf1 = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const nf0 = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 })

/** 1 chữ số thập phân, dấu phẩy: 6,4. Trống → "--". */
export const f1 = (v: number | null | undefined) => (v == null ? "--" : nf1.format(v))
export const f0 = (v: number | null | undefined) => (v == null ? "--" : nf0.format(v))
/** Có dấu: +6,4 / −1,2. */
export const fSigned = (v: number | null | undefined) =>
  v == null ? "--" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf1.format(Math.abs(v))}`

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

/** Giá trị cho <input type="datetime-local"> và ngược lại (giờ VN). */
export const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return ""
  const x = parts(iso)
  return `${x.y}-${x.m}-${x.d}T${x.h}:${x.mi}`
}
export const fromLocalInput = (v: string) => (v ? `${v}:00+07:00` : "")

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
