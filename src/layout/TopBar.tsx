/** Thanh trên (web): tên màn, ô tìm vùng/đồng hồ (mở trên Bản đồ), chuông thông báo. */

import { Link, useNavigate } from "@tanstack/react-router"
import { useEffect, useMemo, useRef, useState } from "react"
import { useDmas, useMarkAllRead, useMeters, useNotifications } from "@/api/queries"
import { Icon, IconButton } from "@/components/Icon"
import { fDateTime } from "@/core/format"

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
    const s = q.trim().toLowerCase()
    if (!s) return []
    return [
      ...dmas
        .filter((d) => d.name.toLowerCase().includes(s))
        .map((d) => ({ key: `d${d.dma_id}`, label: d.name, sub: "DMA", go: { dma: d.dma_id } })),
      ...meters
        .filter((m) => m.name.toLowerCase().includes(s) || m.meter_code.includes(s))
        .map((m) => ({ key: `m${m.meter_code}`, label: m.name, sub: m.meter_code, go: { meter: m.meter_code } })),
    ].slice(0, 12)
  }, [q, dmas, meters])

  return (
    <div className="search">
      <Icon name="search" size={14} strokeWidth={2} />
      <input
        placeholder="Tìm vùng, đồng hồ"
        aria-label="Tìm vùng, đồng hồ"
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
  const { data = [] } = useNotifications()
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
        label="Thông báo"
        onClick={() => {
          setOpen(!open)
          if (!open && unread) markAll.mutate()
        }}
      />
      {unread > 0 && <span className="dot">{unread}</span>}
      {open && (
        <div className="npop">
          {data.length === 0 && <div className="empty">Không có</div>}
          {data.map((n) => (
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
