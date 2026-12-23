/**
 * Ô chọn dùng chung cho cả app, thay <select> của trình duyệt. Không dùng <select> ở màn nào nữa.
 * Phím: ↑ ↓ Home End để di chuyển, Enter hoặc dấu cách để chọn, Esc để đóng, gõ chữ để nhảy tới mục (không cần dấu).
 *
 *   <Select value={team} onChange={setTeam} placeholder="Chọn đội" options={teams.map((t) => ({ value: t.team_id, label: t.name }))} />
 *   <Select value={type} onChange={setType} options={[{ value: "valve", label: "Đóng mở van", color: "var(--violet)" }]} />
 */

import { type CSSProperties, type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { fold } from "@/core/text"
import { Icon } from "./Icon"

export interface SelectOption<V extends string> {
  value: V
  label: string
  /** Chấm màu trước tên. */
  color?: string
}

interface Props<V extends string> {
  value: V | ""
  onChange: (v: V) => void
  options: readonly SelectOption<V>[]
  /** Chữ mờ khi chưa chọn; không nằm trong danh sách. */
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  /** Không viền, nằm trong một cụm đã có viền (lớp .pick). */
  bare?: boolean
}

const MIN_W = 180
const MAX_W = 420

const dot = (color?: string) => color && <i className="seldot" style={{ background: color }} />

export function Select<V extends string>({
  value,
  onChange,
  options,
  placeholder,
  ariaLabel,
  disabled,
  bare,
}: Props<V>) {
  const id = useId()
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const typed = useRef({ text: "", at: 0 })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [pos, setPos] = useState<{ up: boolean; style: CSSProperties }>({ up: false, style: { visibility: "hidden" } })
  const current = options.find((o) => o.value === value)
  const off = disabled || options.length === 0

  const show = () => {
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    )
    setOpen(true)
  }
  const pick = (i: number) => {
    setOpen(false)
    const o = options[i]
    if (o && o.value !== value) onChange(o.value)
  }

  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      if (!btn.current || !pop.current) return
      const r = btn.current.getBoundingClientRect()
      const h = pop.current.offsetHeight
      const gap = bare ? 13 : 6
      const w = Math.min(Math.max(r.width, MIN_W), MAX_W, window.innerWidth - 16)
      const up = r.bottom + gap + h > window.innerHeight - 8 && r.top > window.innerHeight - r.bottom
      setPos({
        up,
        style: {
          left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)),
          top: up ? Math.max(8, r.top - gap - h) : r.bottom + gap,
          width: w,
        },
      })
    }
    place()
    window.addEventListener("resize", place)
    window.addEventListener("scroll", place, true)
    return () => {
      window.removeEventListener("resize", place)
      window.removeEventListener("scroll", place, true)
    }
  }, [open, bare])

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" })
  }, [open, active, id])

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      const t = e.target as Node
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false)
    }
    // Chặn ở window để Esc chỉ đóng danh sách, không đóng hộp thoại bên dưới.
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.stopPropagation()
      setOpen(false)
    }
    window.addEventListener("pointerdown", outside, true)
    window.addEventListener("keydown", esc, true)
    return () => {
      window.removeEventListener("pointerdown", outside, true)
      window.removeEventListener("keydown", esc, true)
    }
  }, [open])

  const onKeyDown = (e: KeyboardEvent) => {
    const { key } = e
    const last = options.length - 1
    if (key === "Tab") return setOpen(false)
    const now = Date.now()
    const typing = now - typed.current.at < 700 && typed.current.text !== ""
    if (key.length === 1 && (key !== " " || typing) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault()
      typed.current = { text: (typing ? typed.current.text : "") + key, at: now }
      const q = fold(typed.current.text)
      const i = options.findIndex((o) => fold(o.label).startsWith(q))
      if (!open) show()
      if (i >= 0) setActive(i)
      return
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(key)) return
    e.preventDefault()
    if (!open) return show()
    if (key === "ArrowDown") setActive(Math.min(last, active + 1))
    else if (key === "ArrowUp") setActive(Math.max(0, active - 1))
    else if (key === "Home") setActive(0)
    else if (key === "End") setActive(last)
    else pick(active)
  }

  return (
    <>
      <button
        ref={btn}
        type="button"
        role="combobox"
        className={`sel${bare ? " bare" : ""}`}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        disabled={off}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
      >
        {dot(current?.color)}
        <span className={`selv${current ? "" : " selnone"}`}>{current?.label ?? placeholder}</span>
        <span className="selchev">
          <Icon name="chevDown" size={13} strokeWidth={2} />
        </span>
      </button>
      {open &&
        createPortal(
          <div ref={pop} id={id} role="listbox" className={`selpop${pos.up ? " up" : ""}`} style={pos.style}>
            {options.map((o, i) => (
              // biome-ignore lint/a11y/useKeyWithClickEvents: phím do nút giữ tiêu điểm xử lý
              // biome-ignore lint/a11y/useFocusableInteractive: tiêu điểm ở nút, mục đang trỏ báo qua aria-activedescendant
              <div
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={o.value === value}
                className={`selopt${i === active ? " at" : ""}`}
                onPointerMove={() => i !== active && setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(i)}
              >
                {dot(o.color)}
                <span>{o.label}</span>
                {o.value === value && <Icon name="check" size={16} strokeWidth={2} />}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  )
}
