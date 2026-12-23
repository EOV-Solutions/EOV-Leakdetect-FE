/** Nút mở danh sách có ô tìm và ô đánh dấu, để chọn vài DMA hoặc đồng hồ trong nhiều cái. Đủ `max` thì khoá các ô còn lại. */

import { type ReactNode, useEffect, useRef, useState } from "react"
import { Icon } from "@/components/Icon"
import { Empty } from "@/components/ui"
import { matches } from "@/core/text"

export interface PickOption {
  id: string
  name: string
  /** Chữ hoặc nhãn bên phải tên. */
  note?: ReactNode
  /** Chữ thêm để tìm (tên DMA của đồng hồ). */
  find?: string
}

export function MultiPick({
  label,
  options,
  chosen,
  max,
  onToggle,
}: {
  label: string
  options: PickOption[]
  chosen: string[]
  max: number
  onToggle: (id: string) => void
}) {
  const box = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("pointerdown", outside, true)
    window.addEventListener("keydown", esc)
    return () => {
      window.removeEventListener("pointerdown", outside, true)
      window.removeEventListener("keydown", esc)
    }
  }, [open])
  const list = text.trim() ? options.filter((o) => matches(`${o.name} ${o.find ?? ""}`, text)) : options
  return (
    <span className="mpick" ref={box}>
      <button
        type="button"
        className="mpbtn"
        aria-expanded={open}
        onClick={() => {
          setText("")
          setOpen(!open)
        }}
      >
        {label}
        <small>
          {chosen.length}/{max}
        </small>
        <Icon name="chevDown" size={13} strokeWidth={2} />
      </button>
      {open && (
        <div className="mppop">
          {/* biome-ignore lint/a11y/noAutofocus: mở ra để tìm ngay */}
          <input type="search" autoFocus aria-label="Tìm" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="mplist">
            {list.map((o) => {
              const on = chosen.includes(o.id)
              return (
                <label key={o.id} className={!on && chosen.length >= max ? "off" : undefined}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={!on && chosen.length >= max}
                    onChange={() => onToggle(o.id)}
                  />
                  <span>{o.name}</span>
                  {o.note}
                </label>
              )
            })}
            {!list.length && <Empty />}
          </div>
        </div>
      )}
    </span>
  )
}
