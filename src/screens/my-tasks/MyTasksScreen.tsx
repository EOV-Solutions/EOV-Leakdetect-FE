/** Gói B. Màn Việc của tôi /my-tasks (điện thoại): danh sách, chi tiết, gửi kết quả. */

import { useNavigate, useSearch } from "@tanstack/react-router"
import { useState } from "react"
import { useMapGeo, useMe, useMyTasks } from "@/api/queries"
import type { Task } from "@/api/types"
import { DmaThumb } from "@/components/DmaThumb"
import { Icon } from "@/components/Icon"
import { boundsOf, DmaLayer, MapView, MeterLayer } from "@/components/MapView"
import { AlertFlagTags, PriorityTag, Tag } from "@/components/Tag"
import { Empty, QueryState } from "@/components/ui"
import { fDate, fDateTime, fSigned } from "@/core/format"
import { ALERT_FLAG, ALERT_STATE, EVENT_KIND, EVENT_NUMBER, signLabel } from "@/core/labels"
import { PhoneHeader } from "@/layout/PhoneShell"
import { EventNumbers } from "@/screens/alerts/EventNumbers"
import { FieldReportView } from "@/screens/alerts/FieldReportView"
import { TaskForm } from "./TaskForm"

type Geom = GeoJSON.Polygon | GeoJSON.MultiPolygon | undefined

const late = (t: Task) => t.active && t.alert.flags.includes("overdue")

export function MyTasksScreen() {
  const { id, form } = useSearch({ from: "/_app/my-tasks" })
  const q = useMyTasks()
  const task = id ? q.data?.find((t) => t.alert.alert_id === id) : undefined
  if (id && task) return form ? <TaskForm task={task} /> : <TaskDetail task={task} />
  return <TaskList q={q} />
}

function TaskList({ q }: { q: ReturnType<typeof useMyTasks> }) {
  const me = useMe().data
  const navigate = useNavigate()
  const geo = useMapGeo().data
  const [tab, setTab] = useState<"act" | "done">("act")
  const act = q.data?.filter((t) => t.active) ?? []
  const done = q.data?.filter((t) => !t.active) ?? []
  const ls = tab === "act" ? act : done
  return (
    <div className="phb">
      {me && <PhoneHeader me={me} />}
      <div className="fseg">
        <button type="button" className={tab === "act" ? "on" : ""} onClick={() => setTab("act")}>
          Đang làm{q.data && !q.isError && <b>{act.length}</b>}
        </button>
        <button type="button" className={tab === "done" ? "on" : ""} onClick={() => setTab("done")}>
          Đã xong{q.data && !q.isError && <b>{done.length}</b>}
        </button>
      </div>
      <div className="flist">
        <QueryState q={q}>
          {() =>
            ls.length ? (
              ls.map((t) => (
                <button
                  key={t.alert.alert_id}
                  type="button"
                  className="fcard"
                  onClick={() => navigate({ to: "/my-tasks", search: { id: t.alert.alert_id } })}
                >
                  <span className="fz">
                    <DmaThumb
                      geometry={geo?.dmas.find((d) => d.dma_id === t.alert.dma_id)?.geometry}
                      color={t.active ? "var(--leak)" : "var(--gap)"}
                    />
                  </span>
                  <span className="t">
                    <b>{t.alert.dma_name}</b>
                    <small>
                      {t.alert.alert_no} · {t.alert.due_date ? `Hạn ${fDate(t.alert.due_date)}` : "--"}
                      {late(t) && <em className="hp"> · Quá hạn</em>}
                    </small>
                    <span className="ftg">
                      <PriorityTag priority={t.alert.priority} />
                    </span>
                  </span>
                  <span className="fv">
                    <b>{fSigned(t.alert.latest_excess_m3h)}</b>
                    <small>m³/h</small>
                  </span>
                </button>
              ))
            ) : (
              <Empty>Không có việc</Empty>
            )
          }
        </QueryState>
      </div>
    </div>
  )
}

const Fr = ({ k, v, c }: { k: string; v: string; c?: string }) => (
  <div className="fr">
    <span>{k}</span>
    <b style={c ? { color: c } : undefined}>{v}</b>
  </div>
)

function TaskDetail({ task: t }: { task: Task }) {
  const navigate = useNavigate()
  const geo = useMapGeo().data
  const a = t.alert
  const geom: Geom = geo?.dmas.find((d) => d.dma_id === a.dma_id)?.geometry
  const pts = (geo?.meters ?? []).filter((m) => t.meters.some((x) => x.meter_code === m.meter_code))
  const fit = geom
    ? boundsOf(
        [geom],
        pts.map((p) => [p.lat, p.lon]),
      )
    : null
  const isLate = late(t)
  const r = t.my_report
  const canEdit = !t.active && r != null && !r.locked && a.state !== "closed"
  const st = ALERT_STATE[a.state]
  return (
    <div className="phb">
      <div className="phtop">
        <button
          type="button"
          className="ibtn"
          aria-label="Quay lại"
          onClick={() => navigate({ to: "/my-tasks", search: {} })}
        >
          <Icon name="back" size={22} />
        </button>
        <b>{a.alert_no}</b>
        <span className="sp" />
      </div>
      <div className="fhero">
        <MapView className="fmini" interactive={false} zoomControl={false} fit={fit}>
          {geom && <DmaLayer items={[{ dma_id: a.dma_id, geometry: geom, color: "var(--leak)" }]} />}
          <MeterLayer
            items={pts.map((p) => ({ meter_code: p.meter_code, lat: p.lat, lon: p.lon, color: "var(--pipe)" }))}
          />
        </MapView>
        <div className="fht">
          <b>{a.dma_name}</b>
          <span className="ftg">
            <PriorityTag priority={a.priority} />
            <AlertFlagTags flags={a.flags.filter((f) => f === "overdue" || f === "urgent")} />
          </span>
        </div>
      </div>
      <div className="fbox">
        <div className="fk">
          <div>
            <small>{EVENT_NUMBER.excess}</small>
            <b style={{ color: "var(--leak)" }}>
              {fSigned(a.latest_excess_m3h)}
              {a.latest_excess_m3h != null && <i>m³/h</i>}
            </b>
          </div>
          <div>
            <small>Bắt đầu nghi rò rỉ</small>
            <b>{fDateTime(a.leak_started_at)}</b>
          </div>
          <div>
            <small>Hạn</small>
            <b style={isLate ? { color: "var(--red)" } : undefined}>{fDate(a.due_date)}</b>
          </div>
        </div>
      </div>
      <div className="fbox">
        <h4>Công việc</h4>
        <Fr k="Mã cảnh báo" v={a.alert_no} />
        <Fr k="Đội" v={a.team_name ?? "--"} />
        <Fr k="Trạng thái" v={st.label} c={st.color} />
        {a.state !== "closed" && a.flags.filter((f) => f !== "overdue").length > 0 && (
          <Fr
            k="Ghi chú"
            v={a.flags
              .filter((f) => f !== "overdue")
              .map((f) => ALERT_FLAG[f].label)
              .join(", ")}
          />
        )}
      </div>
      <div className="fbox">
        <h4>Các lần nghi rò rỉ</h4>
        {[...t.events]
          .sort((x, y) => y.seq_no - x.seq_no)
          .map((e) => (
            <div
              className="fm"
              key={e.event_code}
              style={e.status === "RETRACTED" ? { textDecoration: "line-through" } : undefined}
            >
              <span className="t">
                <b>Lần {e.seq_no}</b>
                <small>
                  {fDateTime(e.started_at_est)} →{" "}
                  {(e.ended_at ?? e.retracted_at) ? fDateTime(e.ended_at ?? e.retracted_at) : "nay"}
                </small>
                <EventNumbers e={e} />
              </span>
              {e.kind !== "LEAK" && <Tag color="var(--gap)">{EVENT_KIND[e.kind]}</Tag>}
            </div>
          ))}
      </div>
      <div className="fbox">
        <h4>Đồng hồ tổng</h4>
        {t.meters.map((m) => (
          <div className="fm" key={m.meter_code}>
            <span className="t">
              <b>{m.name}</b>
              <small>{signLabel(m.sign)}</small>
            </span>
          </div>
        ))}
      </div>
      {r && (
        <div className="fbox">
          <h4>Kết quả đã gửi</h4>
          <FieldReportView r={r} />
        </div>
      )}
      {(t.active || canEdit) && (
        <div className="fact">
          <button
            type="button"
            className="pri fbig"
            onClick={() => navigate({ to: "/my-tasks", search: { id: a.alert_id, form: true } })}
          >
            {t.active ? "Gửi kết quả" : "Sửa kết quả"}
          </button>
        </div>
      )}
    </div>
  )
}
