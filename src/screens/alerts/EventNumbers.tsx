/**
 * Số liệu của một lần nghi rò rỉ: lượng nước mất, phần vượt, xu hướng.
 * Lần đã kết thúc hoặc đã rút lại chỉ hiện lượng nước mất: lúc đó phần vượt có thể âm (tài liệu AI 22/12, mục 2.3).
 */

import type { LeakEvent } from "@/api/types"
import { f0, fSigned } from "@/core/format"
import { EVENT_NUMBER, TREND } from "@/core/labels"

export function EventNumbers({ e }: { e: LeakEvent }) {
  const live = e.status !== "ENDED" && e.status !== "RETRACTED"
  return (
    <span className="evnum">
      <span>
        <small>{EVENT_NUMBER.lost}</small>
        <b>{e.lost_m3 != null ? `${f0(e.lost_m3)} m³` : "--"}</b>
      </span>
      {live && (
        <>
          <span>
            <small>{EVENT_NUMBER.excess}</small>
            <b>{e.excess_m3h != null ? `${fSigned(e.excess_m3h)} m³/h` : "--"}</b>
          </span>
          <span>
            <small>{EVENT_NUMBER.trend}</small>
            <b>{e.trend ? TREND[e.trend] : "--"}</b>
          </span>
        </>
      )}
    </span>
  )
}
