/**
 * Ô nhập ngày (dd/mm/yyyy) và ngày giờ (dd/mm/yyyy HH:mm, 24 giờ), không theo ngôn ngữ của trình duyệt.
 * Bấm vào ô mở lịch; vẫn gõ tay được rồi Enter hoặc rời ô. Gõ sai, ngoài min–max: ô viền đỏ, không báo onChange.
 * Ô ngày: chọn ngày là xong. Ô ngày giờ: chọn ngày, giờ, phút rồi "Áp dụng" (bấm ra ngoài cũng nhận, Esc thì bỏ).
 * Giá trị cùng dạng với ô date/datetime-local của trình duyệt, giờ VN (xem toLocalInput, fromLocalInput).
 *
 *   <DateInput value="2026-12-22" onChange={…} />           <DateTimeInput value="2026-12-22T14:05" onChange={…} />
 */

import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react"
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
  /** Không có nút lịch riêng (ô nằm trong một cụm đã có biểu tượng). */
  bare?: boolean
  /** Ô này là một đầu của khoảng: lịch tô các ngày từ đầu này tới đầu kia. */
  pair?: { side: "from" | "to"; other: string }
}

const p2 = (n: number) => String(n).padStart(2, "0")
const DOW = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
const HOURS = Array.from({ length: 24 }, (_, i) => p2(i))
const POP_W = 296
const TIME_W = 116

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

function PickerInput({
  value,
  onChange,
  min,
  max,
  disabled,
  required,
  ariaLabel,
  bare,
  pair,
  time,
}: Props & { time: boolean }) {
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

  return (
    <span className={`dti${bad ? " bad" : ""}${open ? " open" : ""}${bare ? " bare" : ""}`} ref={box}>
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
        onClick={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value)
          setBad(false)
          setOpen(false)
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setOpen(true)
          if (e.key !== "Enter") return
          commit()
          setOpen(false)
        }}
      />
      {!bare && (
        <IconButton icon="cal" label="Chọn ngày" size={16} disabled={disabled} onClick={() => setOpen(!open)} />
      )}
      {open && box.current && (
        <Calendar
          anchor={box.current}
          value={value}
          min={min}
          max={max}
          time={time}
          pair={pair}
          onDraft={(v) => {
            setText(show(v))
            setBad(false)
          }}
          onDone={(v) => {
            setOpen(false)
            if (v != null && v !== value) onChange(v)
            else if (v === null) setText(show(value))
          }}
        />
      )}
    </span>
  )
}

/** Bây giờ theo giờ VN, "YYYY-MM-DDTHH:mm". */
const nowVn = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16)

function Calendar({
  anchor,
  value,
  min,
  max,
  time,
  pair,
  onDraft,
  onDone,
}: {
  anchor: HTMLElement
  value: string
  min?: string
  max?: string
  time: boolean
  pair?: Props["pair"]
  onDraft: (v: string) => void
  /** Đóng lịch: giá trị đã chọn; undefined = không đổi; null = bỏ (Esc). */
  onDone: (v: string | null | undefined) => void
}) {
  const pop = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState(value)
  const [months, setMonths] = useState(false)
  const day = draft.slice(0, 10)
  const start = day || nowVn().slice(0, 10)
  const [[y, m], setYm] = useState<[number, number]>([Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1])
  const [pos, setPos] = useState<CSSProperties>({ visibility: "hidden" })
  const width = POP_W + (time ? TIME_W : 0)

  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.getBoundingClientRect()
      const h = pop.current?.offsetHeight ?? 340
      const w = Math.min(width, window.innerWidth - 16)
      const below = r.bottom + 6 + h <= window.innerHeight - 8
      setPos({
        left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)),
        top: below ? r.bottom + 6 : Math.max(8, r.top - 6 - h),
        width: w,
      })
    }
    place()
    window.addEventListener("resize", place)
    window.addEventListener("scroll", place, true)
    return () => {
      window.removeEventListener("resize", place)
      window.removeEventListener("scroll", place, true)
    }
  }, [anchor, width])

  const last = useRef({ draft, onDone })
  last.current = { draft, onDone }
  useEffect(() => {
    const off = (e: PointerEvent) => {
      const t = e.target as Node
      if (!pop.current?.contains(t) && !anchor.contains(t)) last.current.onDone(last.current.draft || undefined)
    }
    // Chặn ở window để Esc chỉ đóng lịch, không đóng hộp thoại bên dưới.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.stopPropagation()
      last.current.onDone(null)
    }
    window.addEventListener("pointerdown", off, true)
    window.addEventListener("keydown", esc, true)
    return () => {
      window.removeEventListener("pointerdown", off, true)
      window.removeEventListener("keydown", esc, true)
    }
  }, [anchor])

  const clamp = (v: string) => (min && v < min ? min : max && v > max ? max : v)
  const hm = draft.slice(11, 16) || "00:00"
  const [hh, mi] = hm.split(":")
  const pick = (date: string, t: string) => {
    const v = clamp(time ? `${date}T${t}` : date)
    if (!time) return onDone(v)
    setDraft(v)
    onDraft(v)
  }
  const move = (k: number) => {
    const d = new Date(Date.UTC(months ? y + k : y, months ? m : m + k, 1))
    setYm([d.getUTCFullYear(), d.getUTCMonth()])
  }
  const now = nowVn()
  const today = now.slice(0, 10)
  const okNow = (!min || now.slice(0, min.length) >= min) && (!max || now.slice(0, max.length) <= max)
  const minutes = [...new Set([...Array.from({ length: 12 }, (_, i) => p2(i * 5)), mi])].sort()

  const other = pair?.other.slice(0, 10) ?? ""
  const [lo, hi] = pair?.side === "to" ? [other, day] : [day, other]

  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7
  const count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  const dayClass = (d: string) =>
    [
      d === day && "on",
      d === today && "now",
      pair && lo < hi && d >= lo && d <= hi && "in",
      pair && lo < hi && d === lo && "lo",
      pair && lo < hi && d === hi && "hi",
    ]
      .filter(Boolean)
      .join(" ")

  return createPortal(
    <div className="dpick" ref={pop} style={pos} role="dialog" aria-label="Chọn ngày">
      <div className="dmain">
        <section>
          <header>
            <button type="button" className={`dtitle${months ? " on" : ""}`} onClick={() => setMonths(!months)}>
              {months ? y : `Tháng ${m + 1}, ${y}`}
            </button>
            <span className="sp" />
            <IconButton
              icon="chevLeft"
              label={months ? "Năm trước" : "Tháng trước"}
              size={16}
              onClick={() => move(-1)}
            />
            <IconButton icon="chevRight" label={months ? "Năm sau" : "Tháng sau"} size={16} onClick={() => move(1)} />
          </header>
          {months ? (
            <div className="dmonths">
              {HOURS.slice(0, 12).map((_, i) => {
                const k = `${y}-${p2(i + 1)}`
                const off = (min && k < min.slice(0, 7)) || (max && k > max.slice(0, 7))
                return (
                  <button
                    key={k}
                    type="button"
                    disabled={!!off}
                    className={`${k === day.slice(0, 7) ? "on" : ""}${k === today.slice(0, 7) ? " now" : ""}`}
                    onClick={() => {
                      setYm([y, i])
                      setMonths(false)
                    }}
                  >
                    Tháng {i + 1}
                  </button>
                )
              })}
            </div>
          ) : (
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
                    aria-pressed={d === day}
                    className={dayClass(d)}
                    style={i ? undefined : { gridColumnStart: lead + 1 }}
                    onClick={() => pick(d, hm)}
                  >
                    <span>{i + 1}</span>
                  </button>
                )
              })}
            </div>
          )}
        </section>
        {time && (
          <div className="dtime">
            <TimeCol label="Giờ" items={HOURS} value={hh} disabled={!day} onPick={(h) => pick(day, `${h}:${mi}`)} />
            <TimeCol label="Phút" items={minutes} value={mi} disabled={!day} onPick={(x) => pick(day, `${hh}:${x}`)} />
          </div>
        )}
      </div>
      {(time || okNow) && (
        <footer>
          {okNow && (
            <button
              type="button"
              className="dnow"
              onClick={() => {
                pick(today, now.slice(11))
                setYm([Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1])
              }}
            >
              {time ? "Bây giờ" : "Hôm nay"}
            </button>
          )}
          <span className="sp" />
          {time && (
            <button type="button" className="pri" disabled={!day} onClick={() => onDone(draft)}>
              Áp dụng
            </button>
          )}
        </footer>
      )}
    </div>,
    document.body,
  )
}

/** Cột giờ hoặc phút: cuộn dọc, số đang chọn nằm giữa khi mở. */
function TimeCol({
  label,
  items,
  value,
  disabled,
  onPick,
}: {
  label: string
  items: string[]
  value: string
  disabled: boolean
  onPick: (v: string) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = box.current
    const on = el?.querySelector<HTMLElement>(".on")
    if (el && on) el.scrollTop = on.offsetTop - (el.clientHeight - on.offsetHeight) / 2
  }, [])
  return (
    <div className="dcol">
      <small>{label}</small>
      <div ref={box}>
        {items.map((x) => (
          <button
            key={x}
            type="button"
            disabled={disabled}
            aria-pressed={x === value}
            className={x === value ? "on" : ""}
            onClick={() => onPick(x)}
          >
            {x}
          </button>
        ))}
      </div>
    </div>
  )
}
