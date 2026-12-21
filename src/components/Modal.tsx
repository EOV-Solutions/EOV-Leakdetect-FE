/**
 * Hộp thoại giữa màn (lớp #dlg/.dlgc của demo). Esc hoặc bấm nền để đóng.
 *
 *   <Modal title="Đóng cảnh báo" onClose={…} actions={<><button onClick={…}>Huỷ</button><button className="pri">Đóng cảnh báo</button></>}>
 *     <div className="dlgf">…các ô…</div>
 *   </Modal>
 *
 *   <Confirm title="Xoá người dùng" message="…" okLabel="Xoá" danger onOk={…} onClose={…} />
 */

import { type ReactNode, useEffect, useRef } from "react"
import { createPortal } from "react-dom"

export function Modal({
  title,
  onClose,
  children,
  actions,
  width,
}: {
  title: string
  onClose: () => void
  children?: ReactNode
  actions?: ReactNode
  width?: number
}) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    const first = box.current?.querySelector<HTMLElement>("input,select,textarea")
    setTimeout(() => first?.focus(), 30)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])
  return createPortal(
    <div id="dlg">
      <div className="dlgb" onClick={onClose} aria-hidden="true" />
      <div
        ref={box}
        className="dlgc"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={width ? { width: `min(${width}px, calc(100vw - 32px))` } : undefined}
      >
        <h3>{title}</h3>
        {children}
        {actions && <div className="dlga">{actions}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function Confirm({
  title,
  message,
  okLabel,
  danger,
  busy,
  onOk,
  onClose,
}: {
  title: string
  message?: ReactNode
  okLabel: string
  danger?: boolean
  busy?: boolean
  onOk: () => void
  onClose: () => void
}) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose}>
            Huỷ
          </button>
          <button type="button" className={danger ? "dng" : "pri"} disabled={busy} onClick={onOk}>
            {okLabel}
          </button>
        </>
      }
    >
      {message && <p className="dlgm">{message}</p>}
    </Modal>
  )
}
