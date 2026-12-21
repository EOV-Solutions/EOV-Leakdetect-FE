/** Gói A. Màn Tổng quan /overview. */

import { Link, useNavigate } from "@tanstack/react-router"
import { useMemo, useState } from "react"
import { useAlerts, useDmas, useMapGeo, useMeters, useOpLogs, useOverview } from "@/api/queries"
import type { DmaMapStatus, MapGeo, Overview } from "@/api/types"
import { DmaThumb } from "@/components/DmaThumb"
import { DmaStatusTag } from "@/components/Tag"
import { Card, FilterChips, QueryState, Ring } from "@/components/ui"
import { ALERT_FLAG, ALERT_STATE, DMA_STATUS, METER_SENDING } from "@/core/labels"
import { AlertRow, MeterRow, OpRow } from "../map/parts"

export function OverviewScreen() {
  const ov = useOverview()
  const geo = useMapGeo().data
  return (
    <QueryState q={ov}>
      {(o) => (
        <>
          <Top o={o} />
          <div className="ovcols" style={{ marginTop: 14 }}>
            <div className="stk">
              <ByMonth o={o} />
              <DmaCard geo={geo} />
            </div>
            <Side nowIso={o.analysed_until} geo={geo} />
          </div>
        </>
      )}
    </QueryState>
  )
}

function Top({ o }: { o: Overview }) {
  const nav = useNavigate()
  const goAlerts = (f: "open" | "overdue") => nav({ to: "/alerts", search: { f } })
  const openParts = [
    {
      key: "unassigned",
      label: ALERT_STATE.unassigned.label,
      color: ALERT_STATE.unassigned.color,
      value: o.alerts.unassigned,
    },
    { key: "assigned", label: ALERT_STATE.assigned.label, color: ALERT_STATE.assigned.color, value: o.alerts.assigned },
    {
      key: "close_suggested",
      label: ALERT_FLAG.close_suggested.label,
      color: ALERT_FLAG.close_suggested.color,
      value: o.alerts.close_suggested,
    },
  ]
  const dmaKeys: DmaMapStatus[] = ["leak", "insufficient", "normal"]
  const mParts = [
    { key: "sending", label: METER_SENDING.ok.label, color: METER_SENDING.ok.color, value: o.meters.sending },
    { key: "no_data", label: METER_SENDING.no_data.label, color: METER_SENDING.no_data.color, value: o.meters.no_data },
  ]
  return (
    <div className="ovtop">
      <Card
        title="Cảnh báo nghi rò"
        extra={
          <Link className="lnk" to="/alerts" search={{ f: "all" }}>
            Xem tất cả ›
          </Link>
        }
      >
        <div className="mstat">
          <Ring parts={openParts} total={o.alerts.open} label="đang mở" />
          <FilterChips
            value={null}
            onChange={(k) => goAlerts(k === "overdue" ? "overdue" : "open")}
            items={[
              ...openParts.map((p) => ({ key: p.key, label: p.label, count: p.value, color: p.color })),
              {
                key: "overdue",
                label: ALERT_FLAG.overdue.label,
                count: o.alerts.overdue,
                color: ALERT_FLAG.overdue.color,
              },
            ]}
          />
        </div>
      </Card>
      <Card title="Vùng DMA" extra={<span className="mute small">{o.dmas.total} vùng</span>}>
        <div className="mstat">
          <Ring
            parts={dmaKeys.map((k) => ({ key: k, value: o.dmas[k], color: DMA_STATUS[k].color }))}
            total={o.dmas.total}
            label="vùng DMA"
          />
          <FilterChips
            value={null}
            onChange={() => nav({ to: "/map", search: {} })}
            items={dmaKeys.map((k) => ({
              key: k,
              label: DMA_STATUS[k].label,
              count: o.dmas[k],
              color: DMA_STATUS[k].color,
            }))}
          />
        </div>
      </Card>
      <Card title="Đồng hồ" extra={<span className="mute small">{o.meters.total} đồng hồ</span>}>
        <div className="mstat">
          <Ring
            parts={mParts.map((p) => ({ key: p.key, value: p.value, color: p.color }))}
            total={o.meters.total}
            label="đồng hồ"
          />
          <FilterChips
            value={null}
            onChange={() => nav({ to: "/map", search: {} })}
            items={[
              ...mParts.map((p) => ({ key: p.key, label: p.label, count: p.value, color: p.color })),
              {
                key: "alert",
                label: DMA_STATUS.leak.label,
                count: o.meters.with_open_alert,
                color: DMA_STATUS.leak.color,
              },
            ]}
          />
        </div>
      </Card>
    </div>
  )
}

function ByMonth({ o }: { o: Overview }) {
  const mx = Math.max(1, ...o.by_month.flatMap((m) => [m.opened, m.closed]))
  const rows = (label: string, v: number, c: string) => (
    <div className="rbar" style={{ margin: "3px 0", gridTemplateColumns: "minmax(0,60px) minmax(0,1fr) auto" }}>
      <span>{label}</span>
      <span className="tr">
        <i style={{ width: `${(v / mx) * 100}%`, background: c }} />
      </span>
      <b>{v}</b>
    </div>
  )
  return (
    <Card title="Theo tháng">
      {o.by_month.map((m) => (
        <div key={m.month} style={{ marginBottom: 8 }}>
          {rows(`${m.month.slice(5)}/${m.month.slice(0, 4)}`, m.opened, "var(--leak)")}
          {rows("", m.closed, "var(--gap)")}
        </div>
      ))}
      <div className="lg" style={{ marginTop: 6 }}>
        <span>
          <i style={{ background: "var(--leak)" }} />
          Đang mở
        </span>
        <span>
          <i style={{ background: "var(--gap)" }} />
          Đã đóng
        </span>
      </div>
    </Card>
  )
}

function DmaCard({ geo }: { geo: MapGeo | undefined }) {
  const q = useDmas()
  const nav = useNavigate()
  const [f, setF] = useState<DmaMapStatus | null>(null)
  const items = useMemo(() => {
    const ord = { leak: 0, insufficient: 1, normal: 2 }
    return (q.data ?? [])
      .filter((d) => !f || d.map_status === f)
      .sort((a, b) => ord[a.map_status] - ord[b.map_status] || a.name.localeCompare(b.name, "vi"))
  }, [q.data, f])
  const cnt = (k: DmaMapStatus) => (q.data ?? []).filter((d) => d.map_status === k).length
  return (
    <Card title="Vùng DMA" extra={<span className="mute small">{q.data?.length ?? 0} vùng</span>}>
      <FilterChips
        value={f}
        onChange={setF}
        items={(["leak", "insufficient", "normal"] as const).map((k) => ({
          key: k,
          label: DMA_STATUS[k].label,
          count: cnt(k),
          color: DMA_STATUS[k].color,
        }))}
      />
      <div className="dmal" style={{ marginTop: 10 }}>
        <QueryState q={q}>
          {() =>
            items.map((d) => (
              <button
                type="button"
                key={d.dma_id}
                className="dmr"
                style={{
                  gridTemplateColumns: "30px minmax(0,1fr) auto",
                  textAlign: "left",
                  font: "inherit",
                  color: "inherit",
                  background: "none",
                }}
                onClick={() => nav({ to: "/map", search: { dma: d.dma_id } })}
              >
                <DmaThumb
                  geometry={geo?.dmas.find((g) => g.dma_id === d.dma_id)?.geometry}
                  color={DMA_STATUS[d.map_status].color}
                />
                <span className="t">
                  <b>{d.name}</b>
                  <small>{d.meter_count} đồng hồ</small>
                </span>
                <span className="dmt">
                  {d.open_alert_no && <span className="tag t-leak">{d.open_alert_no}</span>}
                  <DmaStatusTag status={d.map_status} />
                </span>
              </button>
            ))
          }
        </QueryState>
      </div>
    </Card>
  )
}

function Side({ nowIso, geo }: { nowIso: string | null; geo: MapGeo | undefined }) {
  const nav = useNavigate()
  const alerts = useAlerts({ filter: "open" })
  const ops = useOpLogs()
  const meters = useMeters()
  const nowMs = nowIso ? new Date(nowIso).getTime() : 0
  const bad = (meters.data ?? []).filter((m) => m.sending === "no_data")
  const recent = (ops.data ?? [])
    .filter((o) => !o.cancelled)
    .sort((a, b) => b.start_at.localeCompare(a.start_at))
    .slice(0, 4)
  return (
    <div className="stk">
      <Card title="Cảnh báo đang mở" extra={<span className="mute small">{alerts.data?.length ?? 0}</span>}>
        <div className="list mlist">
          <QueryState q={alerts} empty={<div className="empty">Không có</div>}>
            {(l) => l.map((a) => <AlertRow key={a.alert_id} a={a} geo={geo} />)}
          </QueryState>
        </div>
      </Card>
      <Card
        title="Nhật ký vận hành"
        extra={
          <Link className="lnk" to="/op-logs" search={{}}>
            Xem tất cả ›
          </Link>
        }
      >
        <div className="list">
          <QueryState q={ops} empty={<div className="empty">Không có</div>}>
            {() => recent.map((o) => <OpRow key={o.op_log_id} o={o} nowMs={nowMs} />)}
          </QueryState>
        </div>
      </Card>
      <Card title="Đồng hồ không gửi số" extra={<span className="mute small">{bad.length}</span>}>
        <div className="list mlist">
          <QueryState q={meters}>
            {() =>
              bad.length ? (
                bad.map((m) => (
                  <MeterRow
                    key={m.meter_code}
                    m={m}
                    onClick={() => nav({ to: "/map", search: { meter: m.meter_code } })}
                  />
                ))
              ) : (
                <div className="empty">Không có</div>
              )
            }
          </QueryState>
        </div>
      </Card>
    </div>
  )
}
