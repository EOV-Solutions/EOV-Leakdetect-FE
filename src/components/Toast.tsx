/**
 * Toast giữa đáy màn (như demo): báo kết quả hoặc lỗi của thao tác vừa làm. Không chèn câu lỗi vào bố cục.
 *
 *   const toast = useToast()
 *   toast.ok("Đã giao Đội dò rò 1")
 *   toast.error("Chưa lưu được")
 */

import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from "react"

type Kind = "ok" | "error"
type Api = { ok: (text: string) => void; error: (text: string) => void }

const Ctx = createContext<Api | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<{ kind: Kind; text: string; n: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const push = useCallback((kind: Kind, text: string) => {
    clearTimeout(timer.current)
    setItem((x) => ({ kind, text, n: (x?.n ?? 0) + 1 }))
    timer.current = setTimeout(() => setItem(null), kind === "error" ? 4000 : 2400)
  }, [])
  const api = useMemo<Api>(() => ({ ok: (t) => push("ok", t), error: (t) => push("error", t) }), [push])
  return (
    <Ctx.Provider value={api}>
      {children}
      {item && (
        <div
          key={item.n}
          id="toast"
          className={`toast${item.kind === "error" ? " err" : ""}`}
          role={item.kind === "error" ? "alert" : "status"}
        >
          {item.text}
        </div>
      )}
    </Ctx.Provider>
  )
}

export function useToast(): Api {
  const v = useContext(Ctx)
  if (!v) throw new Error("useToast phải nằm trong ToastProvider")
  return v
}
