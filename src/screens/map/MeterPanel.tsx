/**
 * Khung đồng hồ trên màn Bản đồ /map (?meter=…).
 * Thông tin: chi tiết đồng hồ, biểu đồ Q+/Q− và áp lực, bảng số đo gốc, xuất Excel.
 * Phân tích: lưu lượng, áp lực phủ dải bình thường, theo khung giờ, lưu lượng đêm (charts.tsx, chung với khung vùng).
 * Tab đang mở nằm trên đường dẫn (?tab=an). Hai tab dùng chung khoảng thời gian trên đường dẫn (?r=1|7|30 hoặc ?from=…&to=…). Số đo đọc từ DB của app.
 */

import { Link, useNavigate, useSearch } from "@tanstack/react-router"
import { type ReactNode, useMemo, useState } from "react"
import { exportReadingsUrl } from "@/api/meters"
import { useDmas, useMeter, useRawReadings, useReadingStats, useReadings } from "@/api/queries"
import type { Meter, Reading, Series } from "@/api/types"
import { Icon } from "@/components/Icon"
import { Pager } from "@/components/Pager"
import { type ChartRange, type ExtraLine, SeriesChart, SeriesLegend } from "@/components/SeriesChart"
import { DataTable } from "@/components/Table"
import { MeterStatusTag, SignTag } from "@/components/Tag"
import { QueryState, Tabs } from "@/components/ui"
import { f1, f2, fDateTimeY } from "@/core/format"
import type { MeterTab } from "@/core/search"
import { AnalysisCharts, ChartCard, floorTo, iso, MIN15, type Range, RangeBar, useRange } from "./charts"
import { useShown } from "./grid"
import { meterStatus } from "./parts"
import { SideTools } from "./side"

const PAGE_SIZES = [20, 50]
const SIZE_KEY = "map-raw-rows"

export function MeterPanel({ code, onClose }: { code: string; onClose: () => void }) {
  const nav = useNavigate()
  const q = useMeter(code)
  const dmas = useDmas().data
  const s = useSearch({ from: "/_app/map" })
  const tab = s.tab ?? "info"
  const setTab = (t: MeterTab) =>
    nav({ to: "/map", search: { ...s, tab: t === "info" ? undefined : t }, replace: true })
  return (
    <>
      <div className="row">
        <h2 className="sp">{q.data?.name ?? ""}</h2>
        <SideTools onClose={onClose} />
      </div>
      <QueryState q={q}>
        {(m) => (
          <>
            <div className="row" style={{ margin: "8px 0" }}>
              <MeterStatusTag status={meterStatus(m, dmas)} />
            </div>
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                ["info", "Thông tin"],
                ["an", "Phân tích"],
              ]}
            />
            <MeterBody m={m} tab={tab} />
          </>
        )}
      </QueryState>
    </>
  )
}

function MeterBody({ m, tab }: { m: Meter; tab: MeterTab }) {
  const [r, set] = useRange({ first: m.first_reading_at, last: m.last_reading_at })
  return (
    <>
      {tab === "info" && <MeterCards m={m} />}
      <RangeBar r={r} set={set} />
      {tab === "info" ? <MeterInfo m={m} r={r} /> : <AnalysisCharts target={{ meter_code: m.meter_code }} r={r} />}
    </>
  )
}

/** Hàng số liệu của một biểu đồ. */
function Stats({ items }: { items: { label: string; value: number | null; unit: string; digits?: 1 | 2 }[] }) {
  return (
    <div className="kstats">
      {items.map((x) => (
        <div key={x.label}>
          <span>{x.label}</span>
          <b>
            {x.value == null ? "--" : x.digits === 1 ? f1(x.value) : f2(x.value)}
            {x.value != null && <small>{x.unit}</small>}
          </b>
        </div>
      ))}
    </div>
  )
}

/* ---------------------------------------------------------------- Thông tin */

const unit = (v: number | null, u: string) => (v == null ? "--" : `${f2(v)} ${u}`)

function MeterCards({ m }: { m: Meter }) {
  // Vào trước, ra sau.
  const links = m.links.filter((l) => !l.valid_to).sort((a, b) => b.sign - a.sign)
  return (
    <div className="side-g2">
      <div className="box">
        <h3>Thông tin đồng hồ tổng</h3>
        <dl className="kv">
          <Row k="Mã đồng hồ" v={m.meter_code} />
          {links.map((l) => (
            <Row
              key={l.dma_id}
              k={
                <Link to="/map" search={{ dma: l.dma_id }} className="lnk">
                  {l.dma_name}
                </Link>
              }
              v={<SignTag sign={l.sign} />}
            />
          ))}
        </dl>
      </div>
      <div className="box">
        <h3>Dữ liệu SCADA</h3>
        <dl className="kv">
          <Row k="Bắt đầu có dữ liệu" v={fDateTimeY(m.first_reading_at)} />
          <Row k="Mới nhất" v={fDateTimeY(m.last_reading_at)} />
          <Row k="Q+ mới nhất" v={unit(m.last_q, "m³/h")} />
          <Row k="Q− mới nhất" v={unit(m.last_q_rev, "m³/h")} />
          <Row k="P mới nhất" v={unit(m.last_p, "m")} />
        </dl>
      </div>
    </div>
  )
}

/** Số đo → đủ mọi khung 15 phút (khung không có số = thiếu dữ liệu). */
function grid(rs: Reading[], fromMs: number, toMs: number) {
  const by = new Map(rs.map((x) => [new Date(x.ts).getTime(), x]))
  const ts: string[] = []
  const rows: (Reading | undefined)[] = []
  for (let t = floorTo(fromMs, MIN15); t < toMs; t += MIN15) {
    ts.push(iso(t))
    rows.push(by.get(t))
  }
  return { ts, rows }
}

function toSeries(g: ReturnType<typeof grid>, key: "q" | "p"): Series {
  return {
    meter_code: null,
    dma_id: null,
    grain: "15m",
    quantity: key === "p" ? "pressure" : "flow",
    source: "readings",
    unit: key === "p" ? "m" : "m³/h",
    fixed_lower: null,
    fixed_upper: null,
    points: g.ts.map((ts, i) => ({
      ts,
      value: g.rows[i]?.[key] ?? null,
      normal: null,
      lower: null,
      upper: null,
      ref_normal: null,
      is_anomaly: false,
      event_code: null,
      enough_data: !!g.rows[i],
    })),
    op_log_spans: [],
    events: [],
  }
}

const Q_COLOR = "var(--c-q)"
const QR_COLOR = "var(--c-qr)"
const P_COLOR = "var(--c-p)"

function MeterInfo({ m, r }: { m: Meter; r: Range }) {
  const q = useReadings(m.meter_code, r.from, r.to)
  const st = useReadingStats(m.meter_code, r.from, r.to).data
  const [hover, setHover] = useState<string | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [view, setView] = useState<ChartRange>(null)
  const shown = useShown(q, r)
  const { flow, pres, extra } = useMemo(() => {
    const g = grid(q.data ?? [], shown.fromMs, shown.toMs)
    const rev = g.rows.map((x) => x?.q_rev ?? null)
    const extra: ExtraLine[] = rev.some((v) => v != null && v !== 0)
      ? [{ name: "Q−", values: rev, color: QR_COLOR }]
      : []
    return { flow: toSeries(g, "q"), pres: toSeries(g, "p"), extra }
  }, [q.data, shown.fromMs, shown.toMs])
  return (
    <>
      <QueryState q={q} height={300}>
        {() => (
          <>
            <ChartCard
              title="Lưu lượng"
              busy={q.isPlaceholderData}
              legend={
                <SeriesLegend series={flow} plain valueLabel="Q+" valueColor={Q_COLOR} extraLines={extra} omitLone />
              }
              stats={
                <Stats
                  items={[
                    { label: "Trung bình", value: st?.q_avg ?? null, unit: "m³/h" },
                    { label: "Lớn nhất", value: st?.q_max ?? null, unit: "m³/h" },
                    { label: "Nhỏ nhất", value: st?.q_min ?? null, unit: "m³/h" },
                    // { label: "Tổng lượng", value: st?.volume_m3 ?? null, unit: "m³", digits: 1 },
                  ]}
                />
              }
            >
              <SeriesChart
                series={flow}
                height={190}
                plain
                area
                valueColor={Q_COLOR}
                valueLabel="Q+"
                extraLines={extra}
                markTs={pick}
                syncTs={hover}
                view={view}
                onView={setView}
                onHoverTs={setHover}
                ariaLabel="Lưu lượng"
              />
            </ChartCard>
            <ChartCard
              title="Áp lực"
              busy={q.isPlaceholderData}
              legend={<SeriesLegend series={pres} plain valueLabel="Áp lực" valueColor={P_COLOR} omitLone />}
              stats={
                <Stats
                  items={[
                    { label: "Trung bình", value: st?.p_avg ?? null, unit: "m" },
                    { label: "Lớn nhất", value: st?.p_max ?? null, unit: "m" },
                    { label: "Nhỏ nhất", value: st?.p_min ?? null, unit: "m" },
                  ]}
                />
              }
            >
              <SeriesChart
                series={pres}
                height={160}
                plain
                area
                valueLabel="Áp lực"
                valueColor={P_COLOR}
                markTs={pick}
                syncTs={hover}
                view={view}
                onView={setView}
                onHoverTs={setHover}
                ariaLabel="Áp lực"
              />
            </ChartCard>
          </>
        )}
      </QueryState>
      <HistoryTable key={`${r.from}|${r.to}`} code={m.meter_code} r={r} pick={pick} onPick={setPick} />
    </>
  )
}

const Row = ({ k, v }: { k: ReactNode; v: ReactNode }) => (
  <>
    <dt>{k}</dt>
    <dd>{v}</dd>
  </>
)

/** Tiêu đề cột: tên, đơn vị dòng dưới. */
const Th = ({ t, u }: { t: string; u: string }) => (
  <>
    {t}
    <small>{u}</small>
  </>
)

function download(url: string) {
  const a = document.createElement("a")
  a.href = url
  a.download = ""
  a.click()
}

function HistoryTable({
  code,
  r,
  pick,
  onPick,
}: {
  code: string
  r: Range
  pick: string | null
  onPick: (ts: string | null) => void
}) {
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(() => {
    const v = Number(localStorage.getItem(SIZE_KEY))
    return PAGE_SIZES.includes(v) ? v : PAGE_SIZES[0]
  })
  const changeSize = (n: number) => {
    localStorage.setItem(SIZE_KEY, String(n))
    setSize(n)
    setPage(0)
  }
  const q = useRawReadings(code, r.from, r.to, page * size, size)
  const total = q.data?.total ?? 0
  const pickMs = pick ? new Date(pick).getTime() : null
  return (
    <section className="ccard">
      <header>
        <h4>Lịch sử số đo</h4>
        <button type="button" disabled={!total} onClick={() => download(exportReadingsUrl(code, r.from, r.to))}>
          <Icon name="download" size={16} />
          Xuất Excel
        </button>
      </header>
      <QueryState q={q}>
        {(d) => (
          <DataTable
            key={`${size}|${page}`}
            className="htbl"
            maxHeight={380}
            rows={d.rows}
            rowKey={(x) => x.measured_at}
            onRowClick={(x) => onPick(pickMs === new Date(x.measured_at).getTime() ? null : x.measured_at)}
            rowClassName={(x) => (pickMs === new Date(x.measured_at).getTime() ? "on" : "")}
            columns={[
              { key: "t", title: "Thời điểm", render: (x) => fDateTimeY(x.measured_at) },
              { key: "q", title: <Th t="Lưu lượng thuận" u="m³/h" />, num: true, render: (x) => f2(x.flow_fwd) },
              { key: "qr", title: <Th t="Lưu lượng nghịch" u="m³/h" />, num: true, render: (x) => f2(x.flow_rev) },
              { key: "p", title: <Th t="Áp lực" u="m" />, num: true, render: (x) => f2(x.pressure) },
            ]}
          />
        )}
      </QueryState>
      {total > PAGE_SIZES[0] && (
        <footer>
          <Pager page={page} size={size} sizes={PAGE_SIZES} total={total} onPage={setPage} onSize={changeSize} />
        </footer>
      )}
    </section>
  )
}
