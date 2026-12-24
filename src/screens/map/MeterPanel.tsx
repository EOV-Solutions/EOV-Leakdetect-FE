/**
 * Khung đồng hồ trên màn Bản đồ /map (?meter=…).
 * Thông tin: chi tiết đồng hồ, biểu đồ lưu lượng thuận, nghịch và áp lực, bảng số đo gốc, xuất Excel.
 * Phân tích lưu lượng, Phân tích áp lực: phủ dải bình thường, theo khung giờ, lưu lượng đêm (charts.tsx, lưu lượng chung với khung vùng).
 * Tab đang mở nằm trên đường dẫn (?tab=flow|pressure). Các tab dùng chung khoảng thời gian trên đường dẫn (?r=1|7|30 hoặc ?from=…&to=…). Số đo đọc từ DB của app.
 */

import { Link } from "@tanstack/react-router"
import { type ReactNode, useMemo, useState } from "react"
import { exportReadingsUrl } from "@/api/meters"
import { useDmas, useMeter, useRawReadings, useReadingStats, useReadings } from "@/api/queries"
import type { Meter } from "@/api/types"
import { Icon } from "@/components/Icon"
import { Pager } from "@/components/Pager"
import { type ChartRange, type ExtraLine, SeriesChart, SeriesLegend } from "@/components/SeriesChart"
import { DataTable } from "@/components/Table"
import { MeterStatusTag, SignTag } from "@/components/Tag"
import { QueryState } from "@/components/ui"
import { f2, fDateTimeY } from "@/core/format"
import type { PanelTab } from "@/core/search"
import { ChartCard, Stats } from "./card"
import { FlowCharts, PressureCharts, type Range, RangeBar, useRange } from "./charts"
import { onReadingFrames, readingSeries, useShown } from "./grid"
import { CoverageCard } from "./MeterDays"
import { useDayPick } from "./PeriodCard"
import { meterStatus } from "./parts"
import { METER_TABS, PanelTabs, SideTools, usePanelTab } from "./side"

const PAGE_SIZES = [20, 50]
const SIZE_KEY = "map-raw-rows"

export function MeterPanel({ code, onClose }: { code: string; onClose: () => void }) {
  const q = useMeter(code)
  const dmas = useDmas().data
  const tab = usePanelTab(METER_TABS)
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
            <PanelTabs tabs={METER_TABS} />
            <MeterBody m={m} tab={tab} />
          </>
        )}
      </QueryState>
    </>
  )
}

function MeterBody({ m, tab }: { m: Meter; tab: PanelTab }) {
  const [r, set] = useRange({ first: m.first_reading_at, last: m.last_reading_at })
  // Hai tab phân tích xem cùng một ngày.
  const dayPick = useDayPick(r)
  return (
    <>
      {tab === "info" && <MeterCards m={m} />}
      <RangeBar r={r} set={set} />
      {tab === "pressure" ? (
        <PressureCharts code={m.meter_code} r={r} dayPick={dayPick} />
      ) : tab === "flow" ? (
        <FlowCharts target={{ meter_code: m.meter_code }} r={r} dayPick={dayPick} />
      ) : (
        <MeterInfo m={m} r={r} />
      )}
    </>
  )
}

/* ---------------------------------------------------------------- Thông tin */

/** Số mới nhất kèm thời điểm của chính nó: lưu lượng và áp lực có thể dừng ở hai lúc khác nhau. */
const Latest = ({ v, unit, at }: { v: number | null; unit: string; at: string | null }) =>
  v == null ? (
    "--"
  ) : (
    <>
      {f2(v)} {unit} <small>({fDateTimeY(at)})</small>
    </>
  )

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
        <dl className="kv kvt">
          <Row k="Bắt đầu có dữ liệu" v={fDateTimeY(m.first_reading_at)} />
          <Row k="Thời điểm có dữ liệu mới nhất" v={fDateTimeY(m.last_reading_at)} />
          <Row k="Lưu lượng thuận mới nhất" v={<Latest v={m.last_q} unit="m³/h" at={m.last_q_at} />} />
          <Row k="Lưu lượng nghịch mới nhất" v={<Latest v={m.last_q_rev} unit="m³/h" at={m.last_q_rev_at} />} />
          <Row k="Áp lực mới nhất" v={<Latest v={m.last_p} unit="m" at={m.last_p_at} />} />
        </dl>
      </div>
    </div>
  )
}

const FLOW_FWD = "Lưu lượng thuận"
const FLOW_REV = "Lưu lượng nghịch"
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
    const g = onReadingFrames(q.data ?? [], shown.fromMs, shown.toMs)
    const rev = g.rows.map((x) => x?.q_rev ?? null)
    const extra: ExtraLine[] = rev.some((v) => v != null && v !== 0)
      ? [{ name: FLOW_REV, values: rev, color: QR_COLOR }]
      : []
    return { flow: readingSeries(g, "q"), pres: readingSeries(g, "p"), extra }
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
                <SeriesLegend
                  series={flow}
                  plain
                  valueLabel={FLOW_FWD}
                  valueColor={Q_COLOR}
                  extraLines={extra}
                  omitLone
                />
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
                grow
                plain
                area
                valueColor={Q_COLOR}
                valueLabel={FLOW_FWD}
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
                grow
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
      <CoverageCard code={m.meter_code} r={r} />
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
              { key: "q", title: <Th t={FLOW_FWD} u="m³/h" />, num: true, render: (x) => f2(x.flow_fwd) },
              { key: "qr", title: <Th t={FLOW_REV} u="m³/h" />, num: true, render: (x) => f2(x.flow_rev) },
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
