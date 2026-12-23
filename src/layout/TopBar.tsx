/** Thanh trên (web): tên màn, tên công ty, chuông thông báo. */

import { Link } from "@tanstack/react-router"
import { useEffect, useRef, useState } from "react"
import { useMarkAllRead, useNotifications } from "@/api/queries"
import { Icon, IconButton } from "@/components/Icon"
import { Loading } from "@/components/ui"
import { fDateTime } from "@/core/format"

export function TopBar({ title, company }: { title: string; company?: string }) {
  return (
    <header className="top">
      <h1>{title}</h1>
      {company && (
        <div className="cobox" title={company}>
          <Icon name="company" />
          <span>{company}</span>
        </div>
      )}
      <Bell />
    </header>
  )
}

function Bell() {
  const { data = [], isError, isPending } = useNotifications()
  const markAll = useMarkAllRead()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const unread = data.filter((n) => !n.read).length
  useEffect(() => {
    if (!open) return
    const off = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("click", off)
    return () => document.removeEventListener("click", off)
  }, [open])

  return (
    <div className="bell" ref={box}>
      <IconButton
        icon="bell"
        label={isError ? "Thông báo: không tải được" : "Thông báo"}
        onClick={() => {
          setOpen(!open)
          if (!open && unread && !isError) markAll.mutate()
        }}
      />
      {isError ? <span className="dot">!</span> : unread > 0 && <span className="dot">{unread}</span>}
      {open && (
        <div className="npop">
          {isError ? (
            <div className="empty">Không tải được dữ liệu</div>
          ) : isPending ? (
            <Loading />
          ) : (
            data.length === 0 && <div className="empty">Không có</div>
          )}
          {!isError &&
            data.map((n) => (
              <Link
                key={n.notification_id}
                to="/alerts"
                search={n.alert_id ? { id: n.alert_id, f: "all" } : {}}
                onClick={() => setOpen(false)}
              >
                {n.text}
                <small>{fDateTime(n.created_at)}</small>
              </Link>
            ))}
        </div>
      )}
    </div>
  )
}
