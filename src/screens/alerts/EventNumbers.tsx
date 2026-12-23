/** Mức vượt và xu hướng của một lần nghi rò rỉ đang diễn ra (màn Việc của tôi). Đã về bình thường thì không hiện. */

import type { LeakEvent } from "@/api/types"
import { fSigned } from "@/core/format"
import { EVENT_NUMBER, TREND } from "@/core/labels"

export function EventNumbers({ e }: { e: LeakEvent }) {
  if (e.status !== "ONGOING") return null
  return (
    <span className="evnum">
      <span>
        <small>{EVENT_NUMBER.excess}</small>
        <b>{e.excess_m3h != null ? `${fSigned(e.excess_m3h)} m³/h` : "--"}</b>
      </span>
      <span>
        <small>{EVENT_NUMBER.trend}</small>
        <b>{e.trend ? TREND[e.trend] : "--"}</b>
      </span>
    </span>
  )
}
