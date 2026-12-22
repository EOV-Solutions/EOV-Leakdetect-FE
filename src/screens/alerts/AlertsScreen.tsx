/** Gói B. Màn Cảnh báo /alerts: danh sách bên trái, chi tiết bên phải. */

import { useNavigate, useSearch } from "@tanstack/react-router"
import { useMemo, useState } from "react"
import { useAlert, useAlerts, useMapGeo } from "@/api/queries"
import type { AlertDetail, AlertListFilter, AlertSummary, LeakEvent } from "@/api/types"
import { DmaThumb } from "@/components/DmaThumb"
import { Icon, type IconName } from "@/components/Icon"
import { AlertFlagTags, EventStatusTag, PriorityTag, Tag } from "@/components/Tag"
import { Card, Dot, Empty, FilterChips, Kv, QueryState, Ring, Seg } from "@/components/ui"
import { f0, fDate, fDateTime, fDateTimeY, fSigned } from "@/core/format"
import {
  ALERT_FILTER,
  ALERT_FLAG,
  ALERT_STATE,
  CLOSE_REASON,
  CONCLUSION,
  CONFIDENCE,
  EVENT_KIND,
  OP_TYPE,
  SEVERITY_REASON,
  signLabel,
} from "@/core/labels"
import { AssignCard, CloseCard, ConclusionCard, PriorityCard } from "./AlertActions"
import { AlertCharts } from "./AlertCharts"
import { EventNumbers } from "./EventNumbers"
import { FieldReportView } from "./FieldReportView"

const FILTERS: AlertListFilter[] = ["open", "overdue", "closed", "all"]
const FILTER_COLOR: Record<AlertListFilter, string> = {
  open: "var(--leak)",
  overdue: "var(--red)",
  closed: "var(--gap)",
  all: "var(--pipe)",
}

const isOverdue = (a: AlertSummary) => a.state !== "closed" && a.flags.includes("overdue")

function matches(a: AlertSummary, f: AlertListFilter) {
  if (f === "all") return true
  if (f === "closed") return a.state === "closed"
  if (f === "overdue") return isOverdue(a)
  return a.state !== "closed"
}

export function AlertsScreen() {
  const { id, f } = useSearch({ from: "/_app/alerts" })
  const navigate = useNavigate()
  const all = useAlerts({ filter: "all" })
  const geo = useMapGeo().data
  const filter: AlertListFilter = f ?? "open"
  const go = (search: { id?: string; f?: AlertListFilter }) => navigate({ to: "/alerts", search })

  const list = useMemo(() => (all.data ?? []).filter((a) => matches(a, filter)), [all.data, filter])
  const cnt = (k: AlertListFilter) => (all.data ?? []).filter((a) => matches(a, k)).length
  const selected = id ?? list[0]?.alert_id

  const open = cnt("open")
  const over = cnt("overdue")
  return (
    <div className="alerts">
      <Card title="Cảnh báo" className="alst">
        {all.data && !all.isError && (
          <div className="mstat">
            <Ring
              total={cnt("all")}
              label="cảnh báo"
              selected={filter === "all" ? null : filter}
              parts={[
                { key: "open", value: open - over, color: FILTER_COLOR.open },
                { key: "overdue", value: over, color: FILTER_COLOR.overdue },
                { key: "closed", value: cnt("closed"), color: FILTER_COLOR.closed },
              ]}
            />
            <FilterChips
              single
              value={filter}
              onChange={(k) => go({ f: k ?? "all" })}
              items={FILTERS.map((k) => ({ key: k, label: ALERT_FILTER[k], count: cnt(k), color: FILTER_COLOR[k] }))}
            />
          </div>
        )}
        <div className="list mlist">
          <QueryState q={all}>
            {() =>
              list.length ? (
                list.map((a) => (
                  <AlertRow
                    key={a.alert_id}
                    a={a}
                    on={a.alert_id === selected}
                    geometry={geo?.dmas.find((d) => d.dma_id === a.dma_id)?.geometry}
                    onClick={() => go({ id: a.alert_id, f })}
                  />
                ))
              ) : (
                <Empty>Không có cảnh báo</Empty>
              )
            }
          </QueryState>
        </div>
      </Card>
      {selected && <AlertDetailView key={selected} id={selected} />}
    </div>
  )
}

function AlertRow({
  a,
  on,
  geometry,
  onClick,
}: {
  a: AlertSummary
  on: boolean
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon | undefined
  onClick: () => void
}) {
  const closed = a.state === "closed"
  const x: React.ReactNode[] = [fDate(a.alerted_at)]
  if (a.event_count > 1) x.push(`${a.event_count} lần`)
  if (!closed) {
    for (const fl of a.flags)
      x.push(
        <em
          key={fl}
          className={fl === "overdue" || fl === "urgent" ? "hp" : fl === "close_suggested" ? "sg" : undefined}
        >
          {ALERT_FLAG[fl].label}
        </em>,
      )
    if (a.priority === "high")
      x.push(
        <em key="p" className="hp">
          Ưu tiên cao
        </em>,
      )
  } else if (a.close_reason) x.push(<em key="c">{CLOSE_REASON[a.close_reason]}</em>)
  return (
    // biome-ignore lint/a11y/useSemanticElements: hàng danh sách theo lớp .li của demo
    <div
      className={`li mr2 al${on ? " on" : ""}`}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
    >
      <DmaThumb geometry={geometry} color={closed ? "var(--gap)" : ALERT_STATE[a.state].color} />
      <span className="t">
        <b>{a.dma_name}</b>
        <small>
          {x.map((n, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: dòng phụ cố định
            <span key={i}>
              {i > 0 && <Dot />}
              {n}
            </span>
          ))}
        </small>
      </span>
      <span className="vv">
        <b>{a.latest_excess_m3h != null ? fSigned(a.latest_excess_m3h) : f0(a.latest_lost_m3)}</b>
        <small>{a.latest_excess_m3h != null || a.latest_lost_m3 == null ? "m³/h" : "m³"}</small>
      </span>
    </div>
  )
}

function AlertDetailView({ id }: { id: string }) {
  const q = useAlert(id)
  return (
    <div className="adet">
      <QueryState q={q}>{(a) => <Body a={a} />}</QueryState>
    </div>
  )
}

function Body({ a }: { a: AlertDetail }) {
  const navigate = useNavigate()
  const [closing, setClosing] = useState(false)
  // Vùng nhiều đồng hồ: AI phân tích theo lưu lượng cả vùng, nên mở đầu bằng biểu đồ của vùng.
  const [pick, setPick] = useState("")
  const meterCode = a.meters.length === 1 ? a.meters[0].meter_code : pick
  const closed = a.state === "closed"
  const st = ALERT_STATE[a.state]
  const overdue = a.flags.includes("overdue")
  const lastSeq = Math.max(0, ...a.events.map((e) => e.seq_no))
  const meta: [IconName, string, string, string | null, string | null][] = [
    ["clock", "Thời điểm cảnh báo", fDateTime(a.alerted_at), null, null],
    ["flag", "Bắt đầu nghi rò rỉ", fDateTime(a.leak_started_at), "var(--leak)", lastSeq > 1 ? `Lần ${lastSeq}` : null],
    [
      "team",
      "Đội nhận xử lý",
      a.team_name ?? "--",
      null,
      a.due_date ? `Hạn ${fDate(a.due_date)}${overdue ? ", quá hạn" : ""}` : null,
    ],
    ["cal", "Trạng thái", st.label, st.color, null],
  ]
  return (
    <>
      <div className="card ahead">
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="sp">
            <h2 style={{ margin: 0, fontSize: 20 }}>{a.dma_name}</h2>
            <div className="crumb" style={{ margin: "4px 0 0" }}>
              {a.alert_no}
            </div>
            <div className="row" style={{ gap: 6, marginTop: 10 }}>
              {!closed && <AlertFlagTags flags={a.flags} />}
              <PriorityTag priority={a.priority} />
            </div>
          </div>
          <button type="button" onClick={() => navigate({ to: "/map", search: { dma: a.dma_id } })}>
            Xem trên bản đồ
          </button>
          {!closed && !closing && (
            <button type="button" onClick={() => setClosing(true)}>
              Đóng cảnh báo
            </button>
          )}
        </div>
        <div className="ameta">
          {meta.map(([ic, t, x, c, sub]) => (
            <div className="am" key={t} style={{ "--c": c ?? "var(--pipe)" } as React.CSSProperties}>
              <span className="ai">
                <Icon name={ic} />
              </span>
              <span>
                <small>{t}</small>
                <b style={c ? { color: c } : undefined}>{x}</b>
                {sub && <em>{sub}</em>}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="acols">
        <div className="amain">
          <Events events={a.events} />
          {a.meters.length > 0 && (
            <>
              {a.meters.length > 1 && (
                <div className="row mpick">
                  <Seg
                    value={meterCode}
                    onChange={setPick}
                    items={[
                      ["", a.dma_name],
                      ...a.meters.map((m): [string, string] => [m.meter_code, `${m.name} · ${signLabel(m.sign)}`]),
                    ]}
                  />
                </div>
              )}
              <AlertCharts a={a} meterCode={meterCode} />
            </>
          )}
        </div>
        <div className="aside">
          {!closed && closing && <CloseCard a={a} onCancel={() => setClosing(false)} />}
          {!closed && !closing && a.flags.includes("close_suggested") && (
            <div className="card sugc">
              <h3>
                <Icon name="flag" />
                Đề xuất đóng
              </h3>
              <div className="row">
                <span className="sp" />
                <button type="button" className="pri" onClick={() => setClosing(true)}>
                  Đóng cảnh báo
                </button>
              </div>
            </div>
          )}
          {!closed && <AssignCard key={`${a.state}${a.team_id}${a.due_date}`} a={a} />}
          {!closed && <PriorityCard a={a} />}
          {(a.state === "reported" || a.state === "concluded") && <ConclusionCard key={a.conclusion?.saved_at} a={a} />}
          {closed && a.closure && (
            <Card title="Đã đóng">
              <Kv
                rows={[
                  ["Lý do", CLOSE_REASON[a.closure.reason]],
                  ["Lúc", fDateTimeY(a.closure.closed_at)],
                  ["Người đóng", a.closure.closed_by],
                  ...(a.closure.note ? ([["Ghi chú", a.closure.note]] as [string, string][]) : []),
                ]}
              />
            </Card>
          )}
          {a.conclusion && (closed || a.state === "concluded") && (
            <Card title="Kết luận đã lưu">
              <Kv
                rows={[
                  ["Kết luận", CONCLUSION[a.conclusion.code]],
                  ...(a.conclusion.note ? ([["Ghi chú", a.conclusion.note]] as [string, string][]) : []),
                  ["Lúc", `${a.conclusion.saved_by}, ${fDateTime(a.conclusion.saved_at)}`],
                ]}
              />
            </Card>
          )}
          {a.field_reports.map((r) => (
            <Card
              key={r.report_id}
              title="Kết quả hiện trường"
              extra={<span className="mute small">{r.team_name}</span>}
            >
              <FieldReportView r={r} />
            </Card>
          ))}
          {a.op_logs.length > 0 && (
            <Card title="Nhật ký vận hành trùng thời gian">
              <div className="list">
                {a.op_logs.map((o) => (
                  <div
                    key={o.op_log_id}
                    className="li opmi"
                    style={{ "--c": OP_TYPE[o.op_type].color } as React.CSSProperties}
                  >
                    <span className="t">
                      <b>
                        {OP_TYPE[o.op_type].label}
                        {o.note && (
                          <>
                            <Dot />
                            {o.note}
                          </>
                        )}
                      </b>
                      <small>
                        {fDateTime(o.start_at)} → {fDateTime(o.end_at)}
                      </small>
                    </span>
                    {o.cancelled && <Tag color="var(--gap)">Đã huỷ</Tag>}
                  </div>
                ))}
              </div>
            </Card>
          )}
          <Card title="Lịch sử">
            <div className="tl">
              {a.history.map((h) => (
                <div key={`${h.at}${h.text}`} className={h.system ? "sys" : ""}>
                  <b>{fDateTime(h.at)}</b> {h.text}
                  {h.by && (
                    <span className="mute">
                      <Dot />
                      {h.by}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

const fEnd = (e: LeakEvent) => {
  const end = e.ended_at ?? e.retracted_at
  return end ? fDateTime(end) : "nay"
}

function Events({ events }: { events: LeakEvent[] }) {
  const list = [...events].sort((x, y) => y.seq_no - x.seq_no)
  return (
    <Card title="Các lần nghi rò rỉ" extra={<span className="mute small">{events.length} lần</span>}>
      <div className="evl">
        {list.map((e) => {
          const gone = e.status === "RETRACTED"
          const lines = [
            e.note,
            e.severity_reasons.length ? e.severity_reasons.map((r) => SEVERITY_REASON[r]).join("; ") : null,
            `Độ tin cậy: ${CONFIDENCE[e.confidence].toLowerCase()}`,
          ].filter(Boolean)
          return (
            <div
              key={e.event_code}
              className={`evr${e.status === "ONGOING" ? " on" : ""}`}
              style={
                {
                  "--c": gone ? "var(--gap)" : e.status === "ONGOING" ? "var(--leak)" : "var(--gap)",
                  opacity: gone ? 0.7 : 1,
                } as React.CSSProperties
              }
            >
              <span className="evn">{e.seq_no}</span>
              <span className="t" style={gone ? { textDecoration: "line-through" } : undefined}>
                <b>Lần {e.seq_no}</b>
                <small>
                  {fDateTime(e.started_at_est)} → {fEnd(e)}
                  <Dot />
                  Báo lúc {fDateTime(e.detected_at)}
                </small>
                {lines.map((l) => (
                  <small key={l}>{l}</small>
                ))}
                <EventNumbers e={e} />
              </span>
              {e.kind !== "LEAK" && <Tag color="var(--gap)">{EVENT_KIND[e.kind]}</Tag>}
              {e.op_log_overlap.length > 0 && <Tag color="var(--ochre)">Trùng nhật ký vận hành</Tag>}
              <EventStatusTag status={e.status} />
            </div>
          )
        })}
      </div>
    </Card>
  )
}
