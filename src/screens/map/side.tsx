/**
 * Khung bên phải màn Bản đồ /map: kéo rộng hẹp ở mép trái khung (nhớ độ rộng), nút phóng to ở đầu khung
 * (ẩn thanh chức năng và thanh trên, khung chiếm nửa màn).
 */

import {
  type CSSProperties,
  createContext,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import { IconButton } from "@/components/Icon"

const KEY = "ld-side-w"
const MIN_W = 530
const DEFAULT_W = 530

const SideCtx = createContext<{ max: boolean; toggle: () => void }>({ max: false, toggle: () => {} })
export const SideProvider = SideCtx.Provider

/** Nút phóng to / thu nhỏ và nút đóng ở đầu khung. */
export function SideTools({ onClose }: { onClose: () => void }) {
  const { max, toggle } = useContext(SideCtx)
  return (
    <span className="stools">
      <IconButton
        icon={max ? "minimize" : "maximize"}
        label={max ? "Thu nhỏ" : "Phóng to"}
        size={16}
        onClick={toggle}
      />
      <i />
      <IconButton icon="close" label="Đóng" size={16} className="sclose" onClick={onClose} />
    </span>
  )
}

export function useSidePanel() {
  const [w, setW] = useState(() => Math.max(MIN_W, Number(localStorage.getItem(KEY)) || DEFAULT_W))
  const [max, setMax] = useState(false)
  // Lúc vừa phóng to: khung = 50%; kéo tay thì theo độ rộng kéo.
  const [half, setHalf] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.body.classList.toggle("map-max", max)
    if (!max) return
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMax(false)
    window.addEventListener("keydown", esc)
    return () => {
      window.removeEventListener("keydown", esc)
      document.body.classList.remove("map-max")
    }
  }, [max])

  const toggle = useCallback(() => {
    setHalf(!max)
    setMax(!max)
  }, [max])

  const onDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    const wrap = wrapRef.current
    if (!wrap) return
    e.preventDefault()
    const el = e.currentTarget
    try {
      el.setPointerCapture(e.pointerId)
    } catch {
      // con trỏ không còn hoạt động: kéo theo sự kiện trên tay kéo
    }
    const rect = wrap.getBoundingClientRect()
    let last = w
    let moved = false
    const move = (ev: PointerEvent) => {
      if (!ev.buttons) return up()
      moved = true
      last = Math.round(Math.min(rect.width * 0.7, Math.max(MIN_W, rect.right - ev.clientX)))
      setW(last)
      setHalf(false)
    }
    const up = () => {
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", up)
      el.removeEventListener("pointercancel", up)
      el.removeEventListener("lostpointercapture", up)
      document.body.classList.remove("side-dragging")
      if (moved) localStorage.setItem(KEY, String(last))
    }
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", up)
    el.addEventListener("pointercancel", up)
    el.addEventListener("lostpointercapture", up)
    document.body.classList.add("side-dragging")
  }

  const style = { "--side-w": max && half ? "50%" : `${w}px` } as CSSProperties
  return { wrapRef, style, onDragStart, ctx: { max, toggle } }
}
