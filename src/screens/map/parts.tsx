/** Thành phần dùng chung của màn Bản đồ và Tổng quan (gói A). */

import { Link } from "@tanstack/react-router"
import type { CSSProperties } from "react"
import type { AlertSummary, Dma, MapGeo, Meter, OpLog } from "@/api/types"
import { DmaThumb } from "@/components/DmaThumb"
import { Icon } from "@/components/Icon"
import { AlertFlagTags, AlertStateTag, Tag } from "@/components/Tag"
import { Dot } from "@/components/ui"
import { f1, fDateTime, fDuration } from "@/core/format"
import { METER_STATUS, type MeterStatus, OP_TYPE, signLabel } from "@/core/labels"

/** Mất tín hiệu trước; đang gửi số mà thuộc (đang hiệu lực) một DMA nghi rò rỉ thì "leak"; còn lại bình thường. */
export function meterStatus(m: Meter | undefined, dmas: Dma[] | undefined): MeterStatus {
  if (!m) return "ok"
  if (m.sending === "no_data") return "no_data"
  const leak = m.links.some((l) => !l.valid_to && dmas?.find((d) => d.dma_id === l.dma_id)?.map_status === "leak")
  return leak ? "leak" : "ok"
}

/** Biểu tượng đồng hồ tổng (mSvg của demo). */
export function MeterIcon({ color, ring, size = 22 }: { color: string; ring?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,.35))" }}
    >
      {ring && <circle cx="12" cy="12" r="11.2" fill="none" stroke={ring} strokeWidth="1.6" />}
      <circle cx="12" cy="12" r={ring ? 9.2 : 10.5} fill={color} stroke="#fff" strokeWidth="1.6" />
      <path d="M7.2 14.6a5 5 0 1 1 9.6 0" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 13.4l2.6-3.2" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="13.6" r="1.3" fill="#fff" />
    </svg>
  )
}

/** Dòng đồng hồ tổng. dmaId: chỉ hiện chiều của DMA đó; không có thì hiện mọi DMA kèm chiều. */
export function MeterRow({ m, dmaId, dmas, onClick }: { m: Meter; dmaId?: string; dmas?: Dma[]; onClick: () => void }) {
  const ok = m.sending === "ok"
  const links = m.links.filter((l) => !l.valid_to && (!dmaId || l.dma_id === dmaId))
  const sub = links.length
    ? links.map((l) => `${dmaId ? "" : `${l.dma_name} `}${signLabel(l.sign)}`.trim()).join(", ")
    : "--"
  const old = !ok && m.last_q != null
  return (
    <button type="button" className="li mr2" onClick={onClick} style={{ width: "100%", textAlign: "left" }}>
      <span className="mb">
        <MeterIcon color={METER_STATUS[meterStatus(m, dmas)].color} />
      </span>
      <span className="t">
        <b>{m.name}</b>
        <small>
          {sub}
          {!ok && (
            <>
              <Dot />
              {METER_STATUS.no_data.label}
            </>
          )}
        </small>
      </span>
      <span className="vv">
        <b>{f1(m.last_q)}</b>
        <small>
          m³/h
          {old && (
            <>
              <Dot />
              {fDateTime(m.last_q_at)}
            </>
          )}
        </small>
      </span>
    </button>
  )
}

/** Dòng cảnh báo; bấm mở /alerts?id=. */
export function AlertRow({ a, geo }: { a: AlertSummary; geo?: MapGeo }) {
  const g = geo?.dmas.find((d) => d.dma_id === a.dma_id)?.geometry
  const closed = a.state === "closed"
  return (
    <Link to="/alerts" search={{ id: a.alert_id }} className="li mr2 al" style={linkReset}>
      <DmaThumb geometry={g} color={closed ? "var(--gap)" : "var(--leak)"} />
      <span className="t">
        <b>{a.dma_name}</b>
        <small>
          {a.alert_no}
          <Dot />
          {fDateTime(a.alerted_at)}
          {a.event_count > 1 && (
            <>
              <Dot />
              {a.event_count} lần
            </>
          )}
        </small>
        <span className="row" style={{ marginTop: 4, gap: 4 }}>
          <AlertStateTag state={a.state} />
          <AlertFlagTags flags={a.flags} />
        </span>
      </span>
      <span className="vv">
        <b>{a.latest_excess_m3h != null && !closed ? `+${f1(a.latest_excess_m3h)}` : "--"}</b>
        <small>m³/h</small>
      </span>
    </Link>
  )
}

/** Dòng nhật ký vận hành (opMini của demo). */
export function OpRow({ o, nowMs }: { o: OpLog; nowMs: number }) {
  const t = OP_TYPE[o.op_type]
  const running = new Date(o.start_at).getTime() <= nowMs && new Date(o.end_at).getTime() >= nowMs
  return (
    <Link to="/op-logs" search={{}} className="li opmi" style={{ ...linkReset, "--c": t.color } as CSSProperties}>
      <span className="opi">
        <Icon name={o.op_type} size={18} />
      </span>
      <span className="t">
        <b>
          {t.label}
          <Dot />
          {o.dmas.map((d) => d.name).join(", ")}
        </b>
        <small>
          {fDateTime(o.start_at)} → {fDateTime(o.end_at)}
          <Dot />
          {fDuration(o.start_at, o.end_at)}
        </small>
      </span>
      {running && <Tag color="var(--ok)">Đang diễn ra</Tag>}
    </Link>
  )
}

const linkReset: CSSProperties = { color: "inherit", textDecoration: "none" }
