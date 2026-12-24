/** Gom chuỗi 15 phút theo ngày, theo giờ cho các biểu đồ của khung đồng hồ, khung DMA. Chỉ đếm, trung bình, lớn nhất, nhỏ nhất. */

import type { IsoTime, SeriesPoint } from "@/api/types"
import { floorTo, iso } from "./grid"

export const HOUR = 3600e3
export const DAY = 24 * HOUR
const PER_DAY = 96
const FRAME_MIN = 15
/** Dưới 90% số khung thì coi là thiếu dữ liệu. Giờ của nhịp trong ngày: cần 3 trên 4 khung. */
const ENOUGH = 0.9
const HOUR_NEED = 3

export interface Extreme {
  value: number
  at: IsoTime
}

interface Summary {
  /** Số khung có số. */
  have: number
  mean: number | null
  min: Extreme | null
  max: Extreme | null
  /** Trung bình của phần thực tế trừ mức bình thường. */
  over: number | null
  /** Số khung có mức bình thường để so. */
  judged: number
  /** Phút bất thường, cao hơn và thấp hơn mức bình thường. */
  high: number
  low: number
}

/** Một cột của biểu đồ theo thời gian: [at, end). */
export interface Bin extends Summary {
  at: IsoTime
  end: IsoTime
  weekend: boolean
}

export interface DayStat extends Summary {
  /** 00:00 giờ VN. */
  at: IsoTime
  weekend: boolean
  /** Trung bình từng giờ. */
  hours: (number | null)[]
  /** Phút bất thường của từng giờ. */
  bad: number[]
}

/** Cách chia cột của khoảng đang xem; `step`: bề rộng một cột. */
export interface Plan {
  from: number
  to: number
  step: number
}

const ceilTo = (ms: number, step: number) => floorTo(ms - 1, step) + step

/**
 * Các biểu đồ cột chia như nhau: khoảng tới 2 ngày thì mỗi cột một giờ, dài hơn thì một ngày, không gộp hơn nữa.
 * `step`: biểu đồ luôn theo một bề rộng. Giờ, ngày nào có phần nằm trong khoảng thì lấy trọn giờ, ngày đó; cột cuối
 * chưa hết giờ, hết ngày thì bỏ.
 */
export function planOf(
  r: { fromMs: number; toMs: number; lastMs: number },
  step = r.toMs - r.fromMs <= 2 * DAY ? HOUR : DAY,
): Plan {
  let to = ceilTo(r.toMs, step)
  const known = Math.max(r.toMs, r.lastMs)
  if (to - known > step * (1 - ENOUGH)) to = floorTo(known, step)
  return { from: Math.min(to, floorTo(r.fromMs, step)), to, step }
}

/** Khoảng phải tải: trọn các cột, trọn các ngày có phần nằm trong khoảng đang xem. */
export function spanOf(r: { fromMs: number; toMs: number; lastMs: number }) {
  const p = planOf(r)
  return { from: Math.min(p.from, floorTo(r.fromMs, DAY)), to: Math.max(p.to, ceilTo(r.toMs, DAY)) }
}

/** Một cột là "giờ" hay "ngày". */
export const stepName = (step: number) => (step < DAY ? "giờ" : "ngày")

export const stepsOf = (p: Plan) =>
  Array.from({ length: Math.round((p.to - p.from) / p.step) }, (_, i) => p.from + i * p.step)

const isWeekend = (ms: number) => [0, 6].includes(new Date(ms + 7 * HOUR).getUTCDay())

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

export function extremes(points: SeriesPoint[]): { min: Extreme | null; max: Extreme | null } {
  let min: Extreme | null = null
  let max: Extreme | null = null
  for (const p of points) {
    if (p.value == null) continue
    if (!min || p.value < min.value) min = { value: p.value, at: p.ts }
    if (!max || p.value > max.value) max = { value: p.value, at: p.ts }
  }
  return { min, max }
}

export const average = (points: { value: number | null }[]) =>
  mean(points.flatMap((p) => (p.value == null ? [] : [p.value])))

/** Phút bất thường của AI, chia theo cao hơn, thấp hơn mức bình thường. */
export function abnormal(points: SeriesPoint[]) {
  const bad = points.filter((p) => p.is_anomaly && p.value != null)
  const high = bad.filter((p) => (p.value as number) >= (p.normal ?? 0)).length
  return { high: high * FRAME_MIN, low: (bad.length - high) * FRAME_MIN }
}

function summary(ps: SeriesPoint[], frames: number): Summary {
  const have = ps.filter((p) => p.value != null)
  const judged = have.filter((p) => p.normal != null)
  const whole = have.length >= frames * ENOUGH
  return {
    have: have.length,
    mean: whole ? average(have) : null,
    ...(whole ? extremes(have) : { min: null, max: null }),
    over: judged.length >= frames * ENOUGH ? mean(judged.map((p) => (p.value as number) - (p.normal as number))) : null,
    judged: judged.length,
    ...abnormal(have),
  }
}

/** Số của từng cột. */
export function binsOf(points: SeriesPoint[], p: Plan): Bin[] {
  const steps = stepsOf(p)
  const by = steps.map(() => [] as SeriesPoint[])
  for (const x of points) by[Math.floor((Date.parse(x.ts) - p.from) / p.step)]?.push(x)
  return steps.map((t, i) => ({
    at: iso(t),
    end: iso(t + p.step),
    weekend: isWeekend(t),
    ...summary(by[i], p.step / FRAME_MIN / 60e3),
  }))
}

/** Mỗi ngày có phần nằm trong [from, to) một dòng, chỉ tính các số trong khoảng đó. */
export function daysOf(points: SeriesPoint[], from: number, to: number): DayStat[] {
  const out: DayStat[] = []
  const by = new Map<number, SeriesPoint[]>()
  for (const p of points) {
    const t = Date.parse(p.ts)
    if (t < from || t >= to) continue
    const d = floorTo(t, DAY)
    const got = by.get(d)
    if (got) got.push(p)
    else by.set(d, [p])
  }
  for (let d = floorTo(from, DAY); d < to; d += DAY) {
    const ps = by.get(d) ?? []
    const hours = Array.from({ length: 24 }, () => [] as SeriesPoint[])
    for (const p of ps) if (p.value != null) hours[Math.floor((Date.parse(p.ts) - d) / HOUR)].push(p)
    out.push({
      at: iso(d),
      weekend: isWeekend(d),
      ...summary(ps, PER_DAY),
      hours: hours.map((h) => (h.length >= HOUR_NEED ? average(h) : null)),
      bad: hours.map((h) => h.filter((p) => p.is_anomaly).length * FRAME_MIN),
    })
  }
  return out
}

export interface HourStat {
  mean: number | null
  min: number | null
  max: number | null
}

/** Theo giờ trong ngày, trên các ngày đã cho: trung bình, giờ thấp nhất, giờ cao nhất. */
export function hoursOf(days: DayStat[]): HourStat[] {
  return Array.from({ length: 24 }, (_, h) => {
    const xs = days.flatMap((d) => (d.hours[h] == null ? [] : [d.hours[h] as number]))
    return { mean: mean(xs), min: xs.length ? Math.min(...xs) : null, max: xs.length ? Math.max(...xs) : null }
  })
}

/** Số lần xuất hiện của từng mức, mỗi mức rộng `step`; trả phần trăm. */
export function spread(points: { value: number | null }[], maxBins = 25) {
  const xs = points.flatMap((p) => (p.value == null ? [] : [p.value]))
  if (!xs.length) return null
  const lo = Math.min(...xs)
  const hi = Math.max(...xs)
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => (hi - lo) / s <= maxBins) ?? 100
  const first = Math.floor(lo / step)
  const bins = Array.from({ length: Math.floor(hi / step) - first + 1 }, () => 0)
  for (const v of xs) bins[Math.floor(v / step) - first]++
  return { step, bins: bins.map((n, i) => ({ from: (first + i) * step, share: (n / xs.length) * 100 })) }
}

/** Hai đầu của thang màu: bỏ 2% nhỏ nhất, 2% lớn nhất, để một sự cố không làm nhạt cả bản đồ. */
export function shadeRange(xs: number[]): [number, number] {
  if (!xs.length) return [0, 1]
  const s = [...xs].sort((a, b) => a - b)
  const at = (k: number) => s[Math.round((s.length - 1) * k)]
  return [at(0.02), at(0.98)]
}

export const HOURS = Array.from({ length: 24 }, (_, h) => `${h}h`)
