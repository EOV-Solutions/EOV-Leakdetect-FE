import { type PointerEvent, useEffect, useRef, useState } from "react"
import { L, R } from "./plot"

/** Phóng to tối đa: còn ít nhất chừng này điểm trên trục. */
const MIN_SPAN = 6

/**
 * Phóng to trục thời gian như SeriesChart: lăn chuột quanh con trỏ, kéo để dời, bấm đúp để về cả khoảng.
 * `n`: số điểm; `key` đổi (khoảng khác) thì về cả khoảng. [a, b]: chỉ số điểm ở hai mép.
 */
export function useZoom(n: number, w: number, key: string) {
  const full = Math.max(1, n - 1)
  const [kept, setKept] = useState<{ key: string; a: number; b: number } | null>(null)
  const zoomed = kept?.key === key
  const [a, b] = zoomed ? [kept.a, kept.b] : [0, full]
  const [svg, setSvg] = useState<SVGSVGElement | null>(null)
  const drag = useRef<{ x: number; a: number; b: number } | null>(null)
  const pw = w - L - R
  const now = useRef({ a, b, full, key })
  now.current = { a, b, full, key }

  useEffect(() => {
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      const { a, b, full, key } = now.current
      const span = b - a
      // Đã về cả khoảng mà còn lăn ra thì để trang cuộn.
      if (full < MIN_SPAN || (e.deltaY > 0 && span >= full)) return
      e.preventDefault()
      const box = svg.getBoundingClientRect()
      const f = Math.max(0, Math.min(1, (((e.clientX - box.left) / box.width) * w - L) / pw))
      const next = Math.max(MIN_SPAN, span * Math.exp(Math.max(-1, Math.min(1, e.deltaY / 300))))
      if (next >= full) return setKept(null)
      const from = Math.max(0, Math.min(full - next, a + f * (span - next)))
      setKept({ key, a: from, b: from + next })
    }
    svg.addEventListener("wheel", onWheel, { passive: false })
    return () => svg.removeEventListener("wheel", onWheel)
  }, [svg, w, pw])

  return {
    a,
    b,
    xAt: (i: number) => L + ((i - a) / (b - a)) * pw,
    /** Đang kéo thì dời khoảng xem và trả true. */
    pan: (e: PointerEvent, vx: number) => {
      const d = drag.current
      if (!d || !e.buttons || Math.abs(vx - d.x) <= 3) return false
      const from = Math.max(0, Math.min(full - (d.b - d.a), d.a - ((vx - d.x) / pw) * (d.b - d.a)))
      setKept({ key, a: from, b: from + d.b - d.a })
      return true
    },
    start: (vx: number) => {
      drag.current = zoomed ? { x: vx, a, b } : null
    },
    end: () => {
      drag.current = null
    },
    props: { ref: setSvg, onDoubleClick: () => setKept(null), style: zoomed ? { cursor: "grab" } : undefined },
  }
}
