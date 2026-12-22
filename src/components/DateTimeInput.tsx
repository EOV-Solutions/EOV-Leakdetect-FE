/**
 * Ô nhập ngày (dd/mm/yyyy) và ngày giờ (dd/mm/yyyy HH:mm, 24 giờ), không theo ngôn ngữ của trình duyệt.
 * Gõ tay rồi Enter hoặc rời ô, hoặc chọn trên lịch. Gõ sai, ngoài min–max: ô viền đỏ, không báo onChange.
 * Giá trị cùng dạng với ô date/datetime-local của trình duyệt, giờ VN (xem toLocalInput, fromLocalInput).
 *
 *   <DateInput value="2026-12-22" onChange={…} />           <DateTimeInput value="2026-12-22T14:05" onChange={…} />
 */

import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { IconButton } from "./Icon"

interface Props {
  value: string
  onChange: (v: string) => void
  min?: string
  max?: string
  disabled?: boolean
  required?: boolean
  ariaLabel?: string
}

const p2 = (n: number) => String(n).padStart(2, "0")
const DOW = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
const POP_W = 272
const POP_H = 330

/** "2026-12-22T14:05" → "22/12/2026 14:05". */
const show = (v: string) =>
  v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}${v.length > 10 ? ` ${v.slice(11, 16)}` : ""}` : ""

/** Chữ gõ tay → giá trị; sai thì null. */
function parse(s: string, time: boolean): string | null {
  const m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T]+(\d{1,2})[:hH](\d{2}))?$/)
  if (!m || (time && m[4] == null) || (!time && m[4] != null)) return null
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = new Date(Date.UTC(y, mo - 1, d))
  if (t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null
  const date = `${m[3]}-${p2(mo)}-${p2(d)}`
  if (!time) return date
  if (Number(m[4]) > 23 || Number(m[5]) > 59) return null
  return `${date}T${p2(Number(m[4]))}:${m[5]}`
}

export const DateInput = (p: Props) => <PickerInput {...p} time={false} />
export const DateTimeInput = (p: Props) => <PickerInput {...p} time />

function PickerInput({ value, onChange, min, max, disabled, required, ariaLabel, time }: Props & { time: boolean }) {
  const [text, setText] = useState(show(value))
  const [bad, setBad] = useState(false)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    setText(show(value))
    setBad(false)
  }, [value])

  const commit = () => {
    if (text === show(value)) return setBad(false)
    if (!text.trim() && !required) {
      setBad(false)
      return onChange("")
    }
    const v = parse(text, time)
    if (v == null || (min && v < min) || (max && v > max)) return setBad(true)
    setBad(false)
    if (v === value) setText(show(v))
    else onChange(v)
  }
  const close = useCallback(() => setOpen(false), [])

  return (
    <span className={`dti${bad ? " bad" : ""}`} ref={box}>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={time ? "dd/mm/yyyy hh:mm" : "dd/mm/yyyy"}
        aria-label={ariaLabel}
        aria-invalid={bad || undefined}
        disabled={disabled}
        required={required}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setBad(false)
        }}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
      />
      <IconButton icon="cal" label="Chọn ngày" size={15} disabled={disabled} onClick={() => setOpen(!open)} />
      {open && box.current && (
        <Calendar
          anchor={box.current}
          value={value}
          min={min}
          max={max}
          time={time}
          onPick={onChange}
          onClose={close}
        />
      )}
    </span>
  )
}

/** Hôm nay theo giờ VN. */
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)

function Calendar({
  anchor,
  value,
  min,
  max,
  time,
  onPick,
  onClose,
}: {
  anchor: HTMLElement
  value: string
  min?: string
  max?: string
  time: boolean
  onPick: (v: string) => void
  onClose: () => void
}) {
  const pop = useRef<HTMLDivElement>(null)
  const day = value.slice(0, 10)
  const start = day || today()
  const [ym, setYm] = useState<[number, number]>([Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1])
  const [pos, setPos] = useState<CSSProperties>({ visibility: "hidden" })

  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.getBoundingClientRect()
      const h = pop.current?.offsetHeight ?? POP_H
      const below = r.bottom + 4 + h <= window.innerHeight
      setPos({
        left: Math.max(8, Math.min(r.right - POP_W, window.innerWidth - POP_W - 8)),
        top: below ? r.bottom + 4 : Math.max(8, r.top - 4 - h),
        width: POP_W,
      })
    }
    place()
    window.addEventListener("resize", place)
    window.addEventListener("scroll", place, true)
    return () => {
      window.removeEventListener("resize", place)
      window.removeEventListener("scroll", place, true)
    }
  }, [anchor])

  useEffect(() => {
    const off = (e: PointerEvent) => {
      const t = e.target as Node
      if (!pop.current?.contains(t) && !anchor.contains(t)) onClose()
    }
    // Chặn ở window để Esc chỉ đóng lịch, không đóng hộp thoại bên dưới.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.stopPropagation()
      onClose()
    }
    window.addEventListener("pointerdown", off, true)
    window.addEventListener("keydown", esc, true)
    return () => {
      window.removeEventListener("pointerdown", off, true)
      window.removeEventListener("keydown", esc, true)
    }
  }, [anchor, onClose])

  const [y, m] = ym
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7
  const count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  const move = (k: number) => {
    const d = new Date(Date.UTC(y, m + k, 1))
    setYm([d.getUTCFullYear(), d.getUTCMonth()])
  }
  const hm = value.slice(11, 16) || "00:00"
  const pick = (date: string, t: string) => {
    let v = time ? `${date}T${t}` : date
    if (min && v < min) v = min
    if (max && v > max) v = max
    onPick(v)
  }
  const [hh, mi] = hm.split(":")
  const minutes = [...new Set([...Array.from({ length: 12 }, (_, i) => p2(i * 5)), mi])].sort()

  return createPortal(
    <div className="dpick" ref={pop} style={pos} role="dialog" aria-label="Chọn ngày">
      <header>
        <IconButton icon="chevLeft" label="Tháng trước" size={16} onClick={() => move(-1)} />
        <b>
          Tháng {p2(m + 1)}/{y}
        </b>
        <IconButton icon="chevRight" label="Tháng sau" size={16} onClick={() => move(1)} />
      </header>
      <div className="dgrid">
        {DOW.map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: count }, (_, i) => {
          const d = `${y}-${p2(m + 1)}-${p2(i + 1)}`
          const off = (min && d < min.slice(0, 10)) || (max && d > max.slice(0, 10))
          return (
            <button
              key={d}
              type="button"
              disabled={!!off}
              className={`${d === day ? "on" : ""}${d === today() ? " now" : ""}`}
              style={i ? undefined : { gridColumnStart: lead + 1 }}
              onClick={() => {
                pick(d, hm)
                if (!time) onClose()
              }}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
      {time && (
        <footer>
          <select aria-label="Giờ" value={hh} disabled={!day} onChange={(e) => pick(day, `${e.target.value}:${mi}`)}>
            {Array.from({ length: 24 }, (_, i) => (
              <option key={p2(i)}>{p2(i)}</option>
            ))}
          </select>
          :
          <select aria-label="Phút" value={mi} disabled={!day} onChange={(e) => pick(day, `${hh}:${e.target.value}`)}>
            {minutes.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </footer>
      )}
    </div>,
    document.body,
  )
}
