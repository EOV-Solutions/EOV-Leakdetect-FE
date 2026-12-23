/**
 * Một lần nghi rò rỉ (màn Cảnh báo /alerts): nhãn trạng thái và độ tin cậy, câu nội dung của AI, các mốc thời gian,
 * dấu hiệu. Câu nội dung đã có mức vượt nên không ghi lại thành số riêng.
 */

import type { LeakEvent } from "@/api/types"
import { EventStatusTag, Tag } from "@/components/Tag"
import { fDateTime } from "@/core/format"
import { CONFIDENCE, CONFIDENCE_REASON, EVENT_KIND, EVENT_ROW, SEVERITY_REASON, TREND } from "@/core/labels"

/** Ba mã này lặp lại đúng dấu hiệu AI đã nêu tên ở `detected_by`. */
const SAME_AS_SIGN = ["ABRUPT_STEP", "PERSISTENT", "BOTH_STREAMS"]

function stepsOf(e: LeakEvent) {
  const end: [string, string | null] =
    e.status === "RETRACTED"
      ? [EVENT_ROW.retracted, e.retracted_at]
      : e.status === "ENDED"
        ? [EVENT_ROW.ended, e.ended_at]
        : [EVENT_ROW.closeSuggested, e.close_suggested_at]
  return [[EVENT_ROW.started, e.started_at_est], [EVENT_ROW.detected, e.detected_at], end].filter(
    (s): s is [string, string] => !!s[1],
  )
}

export function EventCard({ e }: { e: LeakEvent }) {
  const conf = CONFIDENCE[e.confidence]
  const signs = [
    ...e.detected_by.filter((r) => r.name !== r.code).map((r) => r.name),
    ...e.severity_reasons.filter((r) => !SAME_AS_SIGN.includes(r)).map((r) => SEVERITY_REASON[r]),
  ]
  const rows: [string, string[]][] = [
    [EVENT_ROW.signs, signs],
    [`${EVENT_ROW.confidence} ${conf.label.toLowerCase()} do`, e.confidence_reasons.map((r) => CONFIDENCE_REASON[r])],
    [EVENT_ROW.trend, e.status === "ONGOING" && e.trend && e.trend !== "STABLE" ? [TREND[e.trend]] : []],
  ]
  return (
    <article className={`evc ${e.status.toLowerCase()}`}>
      <header>
        <b>Lần {e.seq_no}</b>
        <EventStatusTag status={e.status} />
        <Tag color={conf.color}>
          {EVENT_ROW.confidence} {conf.label.toLowerCase()}
        </Tag>
        {e.kind !== "LEAK" && <Tag color="var(--gap)">{EVENT_KIND[e.kind]}</Tag>}
        {e.op_log_overlap.length > 0 && <Tag color="var(--ochre)">Trùng nhật ký vận hành</Tag>}
      </header>
      {e.note && <p>{e.note}</p>}
      <ol>
        {stepsOf(e).map(([label, at]) => (
          <li key={label}>
            <small>{label}</small>
            <b>{fDateTime(at)}</b>
          </li>
        ))}
      </ol>
      {rows.some(([, v]) => v.length > 0) && (
        <dl>
          {rows.map(
            ([k, v]) =>
              v.length > 0 && (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v.join("; ")}</dd>
                </div>
              ),
          )}
        </dl>
      )}
    </article>
  )
}
