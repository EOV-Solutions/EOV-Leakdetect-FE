/** Gói A. Bản đồ trên điện thoại (hiện trường): DMA và đồng hồ của việc được giao. */

import { Link } from "@tanstack/react-router"
import { useMemo, useState } from "react"
import { useMapGeo, useMe, useMeters, useMyTasks } from "@/api/queries"
import { DmaThumb } from "@/components/DmaThumb"
import { boundsOf, DmaLayer, LeafletMap, MeterLayer } from "@/components/LeafletMap"
import { PriorityTag } from "@/components/Tag"
import { Dot } from "@/components/ui"
import { f1, fDate } from "@/core/format"
import { METER_SENDING } from "@/core/labels"
import { PhoneHeader } from "@/layout/PhoneShell"

export function MobileMapScreen() {
  const me = useMe().data
  const tasks = useMyTasks().data
  const geo = useMapGeo().data
  const meters = useMeters().data
  const [sel, setSel] = useState<string | null>(null)

  // Mỗi DMA lấy việc mới nhất còn làm (hoặc việc đầu tiên).
  const byDma = useMemo(() => {
    const m = new Map<string, NonNullable<typeof tasks>[number]>()
    for (const t of tasks ?? []) {
      const cur = m.get(t.alert.dma_id)
      if (!cur || (t.active && !cur.active)) m.set(t.alert.dma_id, t)
    }
    return m
  }, [tasks])

  const shapes = useMemo(
    () =>
      (geo?.dmas ?? [])
        .filter((d) => byDma.has(d.dma_id))
        .map((d) => ({
          dma_id: d.dma_id,
          geometry: d.geometry,
          color: byDma.get(d.dma_id)?.active ? "var(--leak)" : "var(--gap)",
          selected: d.dma_id === sel,
        })),
    [geo, byDma, sel],
  )
  const points = useMemo(() => {
    const codes = new Set([...byDma.values()].flatMap((t) => t.meters.map((m) => m.meter_code)))
    return (geo?.meters ?? [])
      .filter((g) => codes.has(g.meter_code))
      .map((g) => ({
        ...g,
        color: METER_SENDING[meters?.find((m) => m.meter_code === g.meter_code)?.sending ?? "ok"].color,
      }))
  }, [geo, byDma, meters])
  const fit = useMemo(
    () =>
      boundsOf(
        shapes.map((s) => s.geometry),
        points.map((p) => [p.lat, p.lon]),
      ),
    [shapes, points],
  )

  const t = sel ? byDma.get(sel) : undefined
  const a = t?.alert
  return (
    <div className="phb flush">
      {me && <PhoneHeader me={me} />}
      <div className="fmapw">
        <LeafletMap className="fmap" fit={fit} center={geo?.center} zoomControl={false}>
          <DmaLayer items={shapes} onClick={setSel} />
          <MeterLayer items={points} />
        </LeafletMap>
        {a && t && (
          <div className="fsheet">
            <Link
              to="/my-tasks"
              search={{ id: a.alert_id }}
              className="fcard"
              style={{ color: "inherit", textDecoration: "none" }}
            >
              <span className="fz">
                <DmaThumb
                  geometry={geo?.dmas.find((g) => g.dma_id === a.dma_id)?.geometry}
                  color={t.active ? "var(--leak)" : "var(--gap)"}
                />
              </span>
              <span className="t">
                <b>{a.dma_name}</b>
                <small>
                  {a.alert_no}
                  <Dot />
                  {a.due_date ? `Hạn ${fDate(a.due_date)}` : "--"}
                  {t.active && a.flags.includes("overdue") && <em className="hp"> · Quá hạn</em>}
                </small>
                <span className="ftg">
                  <PriorityTag priority={a.priority} />
                </span>
              </span>
              <span className="fv">
                <b>{a.latest_excess_m3h ? `+${f1(a.latest_excess_m3h)}` : "--"}</b>
                <small>m³/h</small>
              </span>
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
