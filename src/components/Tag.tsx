/**
 * Nhãn (lớp .tag của demo). Màu lấy từ core/labels.ts.
 *
 *   <Tag color="var(--leak)">Nghi rò</Tag>
 *   <AlertStateTag state={a.state} />  <AlertFlagTags flags={a.flags} />  <PriorityTag priority={a.priority} />
 */

import type { CSSProperties, ReactNode } from "react"
import type { AlertFlag, AlertState, DmaMapStatus, EventStatus, MeterSending, OpType, Priority } from "@/api/types"
import { ALERT_FLAG, ALERT_STATE, DMA_STATUS, EVENT_STATUS, METER_SENDING, OP_TYPE, PRIORITY } from "@/core/labels"

/** Nhãn màu tuỳ ý (như tagc() của demo). */
export function Tag({ color, children, title }: { color: string; children: ReactNode; title?: string }) {
  const style: CSSProperties = { color, background: `color-mix(in srgb, ${color} 14%, var(--panel))` }
  return (
    <span className="tag" style={style} title={title}>
      {children}
    </span>
  )
}

export const AlertStateTag = ({ state }: { state: AlertState }) => (
  <Tag color={ALERT_STATE[state].color}>{ALERT_STATE[state].label}</Tag>
)

export const AlertFlagTags = ({ flags }: { flags: AlertFlag[] }) => (
  <>
    {flags.map((f) => (
      <Tag key={f} color={ALERT_FLAG[f].color}>
        {ALERT_FLAG[f].label}
      </Tag>
    ))}
  </>
)

export const PriorityTag = ({ priority }: { priority: Priority }) => (
  <span className={`tag ${PRIORITY[priority].tag}`}>Ưu tiên {PRIORITY[priority].label.toLowerCase()}</span>
)

export const DmaStatusTag = ({ status }: { status: DmaMapStatus }) => (
  <Tag color={DMA_STATUS[status].color}>{DMA_STATUS[status].label}</Tag>
)

export const EventStatusTag = ({ status }: { status: EventStatus }) => (
  <Tag color={EVENT_STATUS[status].color}>{EVENT_STATUS[status].label}</Tag>
)

export const MeterSendingTag = ({ sending }: { sending: MeterSending }) => (
  <Tag color={METER_SENDING[sending].color}>{METER_SENDING[sending].label}</Tag>
)

/** Loại nhật ký vận hành: chấm màu + chữ (lớp .opty của demo). */
export const OpTypeLabel = ({ type }: { type: OpType }) => (
  <span className="opty" style={{ "--c": OP_TYPE[type].color } as CSSProperties}>
    <i />
    {OP_TYPE[type].label}
  </span>
)
