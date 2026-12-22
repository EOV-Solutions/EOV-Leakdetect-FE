/** Thanh trên (web): tên màn, ô tìm vùng/đồng hồ (mở trên Bản đồ), chuông thông báo. */

import { Link, useNavigate } from "@tanstack/react-router"
import { useEffect, useMemo, useRef, useState } from "react"
import { useDmas, useMarkAllRead, useMeters, useNotifications } from "@/api/queries"
import { Icon, IconButton } from "@/components/Icon"
import { fDateTime } from "@/core/format"
import { matches } from "@/core/text"

export function TopBar({ title }: { title: string }) {
  return (
    <header className="top">
      <h1>{title}</h1>
      <Search />
      <Bell />
    </header>
  )
}

function Search() {
  const [q, setQ] = useState("")
  const [open, setOpen] = useState(false)
  const dmas = useDmas().data ?? []
  const meters = useMeters().data ?? []
  const navigate = useNavigate()
  const hits = useMemo(() => {
    if (!q.trim()) return []
    return [
      ...dmas
        .filter((d) => matches(d.name, q))
        .map((d) => ({ key: `d${d.dma_id}`, label: d.name, sub: "DMA", go: { dma: d.dma_id } })),
      ...meters
        .filter((m) => matches(m.name, q) || matches(m.meter_code, q))
        .map((m) => ({ key: `m${m.meter_code}`, label: m.name, sub: m.meter_code, go: { meter: m.meter_code } })),
    ].slice(0, 12)
  }, [q, dmas, meters])

  return (
    <div className="search">
      <Icon name="search" size={14} strokeWidth={2} />
      <input
        placeholder="Tìm vùng DMA, đồng hồ tổng"
        aria-label="Tìm vùng DMA, đồng hồ tổng"
        autoComplete="off"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && hits.length > 0 && (
        <div className="qres">
          {hits.map((h) => (
            <button
              key={h.key}
              type="button"
              onClick={() => {
                setQ("")
                setOpen(false)
                navigate({ to: "/map", search: h.go })
              }}
            >
              <b>{h.label}</b>
              <small className="mute">{h.sub}</small>
            </button>
          ))}
        </div>
      )}
    </div>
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
            <div className="empty">Đang tải</div>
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
