/**
 * Màn Tổng quan /overview: cả mạng lưới, nhiều DMA và nhiều đồng hồ tổng đặt cạnh nhau.
 * Chi tiết một DMA, một đồng hồ xem ở màn Bản đồ.
 */

import { Link, useNavigate } from "@tanstack/react-router"
import { useAlerts, useMapGeo, useOpLogs, useOverview } from "@/api/queries"
import type { DmaMapStatus, MapGeo, Overview } from "@/api/types"
import { Card, FilterChips, QueryState, Ring } from "@/components/ui"
import { ALERT_FLAG, ALERT_STATE, DMA_STATUS, METER_STATUS } from "@/core/labels"
import { AlertRow, OpRow } from "../map/parts"
import { DaysCard } from "./DaysCard"
import { NightsCard } from "./NightsCard"
import { PressureCard } from "./PressureCard"

/** Số dòng của mỗi khối bên phải; xem hết ở màn riêng. */
const SIDE_ROWS = 3

export function OverviewScreen() {
  const ov = useOverview()
  const geo = useMapGeo().data
  return (
    <QueryState q={ov}>
      {(o) => (
        <>
          <Top o={o} />
          <div className="ovcols" style={{ marginTop: 14 }}>
            <NightsCard />
            <Side geo={geo} />
          </div>
          <div className="ovpair">
            <DaysCard />
            <PressureCard />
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
  const dmaKeys: DmaMapStatus[] = ["leak", "normal", "insufficient"]
  const mParts = [
    { key: "leak", ...METER_STATUS.leak, value: o.meters.leak },
    { key: "ok", ...METER_STATUS.ok, value: o.meters.sending - o.meters.leak },
    { key: "no_data", ...METER_STATUS.no_data, value: o.meters.no_data },
  ]
  return (
    <div className="ovtop">
      <Card
        title="Cảnh báo nghi rò rỉ"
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
      <Card title="Đồng hồ tổng" extra={<span className="mute small">{o.meters.total} đồng hồ tổng</span>}>
        <div className="mstat">
          <Ring
            parts={mParts.map((p) => ({ key: p.key, value: p.value, color: p.color }))}
            total={o.meters.total}
            label="đồng hồ"
          />
          <FilterChips
            value={null}
            onChange={() => nav({ to: "/map", search: {} })}
            items={mParts.map((p) => ({ key: p.key, label: p.label, count: p.value, color: p.color }))}
          />
        </div>
      </Card>
    </div>
  )
}

function Side({ geo }: { geo: MapGeo | undefined }) {
  const alerts = useAlerts({ filter: "open" })
  const ops = useOpLogs()
  const nowMs = Date.now()
  const recent = (ops.data ?? [])
    .filter((o) => !o.cancelled)
    .sort((a, b) => b.start_at.localeCompare(a.start_at))
    .slice(0, SIDE_ROWS)
  return (
    <div className="stk">
      <Card
        title="Cảnh báo đang mở"
        extra={
          <Link className="lnk" to="/alerts" search={{ f: "open" }}>
            Xem tất cả ›
          </Link>
        }
      >
        <div className="list mlist">
          <QueryState q={alerts} empty={<div className="empty">Không có</div>}>
            {(l) => l.slice(0, SIDE_ROWS).map((a) => <AlertRow key={a.alert_id} a={a} geo={geo} brief />)}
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
    </div>
  )
}
