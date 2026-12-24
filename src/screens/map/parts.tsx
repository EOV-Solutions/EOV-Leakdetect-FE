/** Thành phần dùng chung của màn Bản đồ và Tổng quan (gói A). */

import { Link } from "@tanstack/react-router"
import type { CSSProperties } from "react"
import type { AlertSummary, Dma, MapGeo, Meter, OpLog } from "@/api/types"
import { DmaThumb } from "@/components/DmaThumb"
import { Icon } from "@/components/Icon"
import { AlertFlagTags, AlertStateTag, MeterStatusTag, SignTag, Tag } from "@/components/Tag"
import { Dot, Empty } from "@/components/ui"
import { f2, fDateTime, fDuration, fSigned } from "@/core/format"
import { METER_STATUS, type MeterStatus, OP_TYPE, SIGN } from "@/core/labels"

/** Mất tín hiệu trước; đang gửi số mà thuộc (đang hiệu lực) một DMA nghi rò rỉ thì "leak"; còn lại bình thường. */
export function meterStatus(m: Meter | undefined, dmas: Dma[] | undefined): MeterStatus {
  if (!m) return "ok"
  if (m.sending === "no_data") return "no_data"
  const leak = m.links.some((l) => !l.valid_to && dmas?.find((d) => d.dma_id === l.dma_id)?.map_status === "leak")
  return leak ? "leak" : "ok"
}

/** Đồng hồ của một DMA: vào trước, ra sau, rồi theo mã. */
export function inOrder(meters: Meter[], dmaId: string): Meter[] {
  const sign = (m: Meter) => m.links.find((l) => !l.valid_to && l.dma_id === dmaId)?.sign ?? 0
  return [...meters].sort((a, b) => sign(b) - sign(a) || a.meter_code.localeCompare(b.meter_code))
}

export const METER_HUES = 6
/** Mỗi đồng hồ một màu, giữ nguyên ở mọi biểu đồ của tab. Quá số màu thì màu xám. */
export const meterColors = (meters: Meter[]) =>
  new Map(meters.map((m, i) => [m.meter_code, i < METER_HUES ? `var(--m${i + 1})` : "var(--off)"]))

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

/** Đồng hồ tổng của một DMA chia hai cột: Vào bên trái, Ra bên phải. */
export function MeterColumns({
  meters,
  dmaId,
  dmas,
  onPick,
  onPressure,
}: {
  meters: Meter[]
  dmaId: string
  dmas?: Dma[]
  onPick: (m: Meter) => void
  onPressure: (m: Meter) => void
}) {
  return (
    <div className="mcols">
      {([1, -1] as const).map((sign) => {
        const list = meters.filter((m) => m.links.some((l) => !l.valid_to && l.dma_id === dmaId && l.sign === sign))
        return (
          <section key={sign} aria-label={SIGN[sign].label}>
            <SignTag sign={sign} />
            <div className="list mlist">
              {list.map((m) => (
                <MeterRow
                  key={m.meter_code}
                  m={m}
                  dmas={dmas}
                  hideLinks
                  onClick={() => onPick(m)}
                  onPressure={() => onPressure(m)}
                />
              ))}
              {!list.length && <Empty />}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/**
 * Dòng đồng hồ tổng: lưu lượng và áp lực cạnh nhau; dưới tên là các DMA kèm nhãn chiều (hideLinks thì không hiện).
 * onPressure: bấm số áp lực thì mở thẳng biểu đồ áp lực; bấm chỗ khác là onClick.
 */
export function MeterRow({
  m,
  dmas,
  hideLinks,
  onClick,
  onPressure,
}: {
  m: Meter
  dmas?: Dma[]
  hideLinks?: boolean
  onClick: () => void
  onPressure?: () => void
}) {
  const links = hideLinks ? [] : m.links.filter((l) => !l.valid_to).sort((a, b) => b.sign - a.sign)
  const pressure = <Num label="Áp lực" v={m.last_p} unit="m" at={m.last_p_at} />
  return (
    <div className="li mr2 mrow2">
      <span className="mb">
        <MeterIcon color={METER_STATUS[meterStatus(m, dmas)].color} />
      </span>
      <span className="t">
        <button type="button" className="mgo" onClick={onClick}>
          {m.name}
        </button>
        <small className="msign">
          {links.map((l) => (
            <span key={l.link_id}>
              {l.dma_name}
              <SignTag sign={l.sign} />
            </span>
          ))}
          {m.sending !== "ok" && (
            <span>
              <MeterStatusTag status="no_data" />
              {m.last_reading_at && fDateTime(m.last_reading_at)}
            </span>
          )}
        </small>
      </span>
      <span className="mns">
        <span className="mn">
          <Num label="Lưu lượng" v={m.last_q} unit="m³/h" at={m.last_q_at} />
        </span>
        {onPressure && m.last_p != null ? (
          <button type="button" className="mn" onClick={onPressure}>
            {pressure}
          </button>
        ) : (
          <span className="mn">{pressure}</span>
        )}
      </span>
    </div>
  )
}

/** Số mới nhất và thời điểm của chính nó. */
const Num = ({ label, v, unit, at }: { label: string; v: number | null; unit: string; at: string | null }) => (
  <>
    <small>{label}</small>
    <b>
      {f2(v)}
      {v != null && <i>{unit}</i>}
    </b>
    {v != null && <small>{fDateTime(at)}</small>}
  </>
)

/** Dòng cảnh báo; bấm mở /alerts?id=. `brief` (màn Tổng quan): chỉ tên DMA, mã cảnh báo và nhãn. */
export function AlertRow({ a, geo, brief }: { a: AlertSummary; geo?: MapGeo; brief?: boolean }) {
  const g = geo?.dmas.find((d) => d.dma_id === a.dma_id)?.geometry
  const closed = a.state === "closed"
  return (
    <Link to="/alerts" search={{ id: a.alert_id }} className="li mr2 al" style={linkReset}>
      <DmaThumb geometry={g} color={closed ? "var(--gap)" : "var(--leak)"} />
      <span className="t">
        <b>{a.dma_name}</b>
        <small>
          {a.alert_no}
          {!brief && (
            <>
              <Dot />
              {fDateTime(a.alerted_at)}
              {a.event_count > 1 && (
                <>
                  <Dot />
                  {a.event_count} lần
                </>
              )}
            </>
          )}
        </small>
        <span className="row" style={{ marginTop: 4, gap: 4 }}>
          <AlertStateTag state={a.state} />
          <AlertFlagTags flags={a.flags} />
        </span>
      </span>
      {!brief && (
        <span className="vv">
          <b>{closed ? "--" : fSigned(a.latest_excess_m3h)}</b>
          <small>m³/h</small>
        </span>
      )}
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
