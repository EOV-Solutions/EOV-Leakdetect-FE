/** Biểu đồ của một cảnh báo: đêm và 15 phút, theo đồng hồ chọn; `meterCode` trống là cả vùng. */

import { useMemo } from "react"
import { useSeries } from "@/api/queries"
import type { AlertDetail, Series } from "@/api/types"
import { SeriesChart, SeriesLegend } from "@/components/SeriesChart"
import { Card, Kpis, QueryState } from "@/components/ui"
import { daysAgo, f1, fDateTime, fSigned } from "@/core/format"
import { CHART_LEGEND, EVENT_NUMBER } from "@/core/labels"

const last = (s: Series) => [...s.points].reverse().find((p) => p.value != null)

export function AlertCharts({ a, meterCode }: { a: AlertDetail; meterCode: string }) {
  const to = useMemo(() => {
    const t = a.closed_at ? new Date(a.closed_at).getTime() : Date.now()
    return new Date(Math.ceil(t / 3600e3) * 3600e3).toISOString()
  }, [a.closed_at])
  const target = meterCode ? { meter_code: meterCode } : { dma_id: a.dma_id }
  const night = useSeries({ ...target, grain: "night", from: daysAgo(60, Date.parse(to)), to })
  const q15 = useSeries({ ...target, grain: "15m", from: daysAgo(7, Date.parse(to)), to })
  const codes = a.events.map((e) => e.event_code)
  return (
    <>
      <Card title={CHART_LEGEND.night}>
        <QueryState q={night}>
          {(s) => (
            <>
              <Kpis
                items={[
                  { label: "Đêm gần nhất", value: f1(last(s)?.value), unit: "m³/h" },
                  {
                    label: EVENT_NUMBER.excess,
                    value: fSigned(a.latest_excess_m3h),
                    unit: "m³/h",
                    color: "var(--leak)",
                  },
                  { label: "Bắt đầu nghi rò rỉ", value: fDateTime(a.leak_started_at) },
                ]}
              />
              <SeriesChart
                series={s}
                height={230}
                eventCodes={codes}
                markTs={a.leak_started_at}
                ariaLabel={CHART_LEGEND.night}
              />
              <SeriesLegend series={s} />
            </>
          )}
        </QueryState>
      </Card>
      <Card title="Lưu lượng 15 phút">
        <QueryState q={q15}>
          {(s) => (
            <>
              <Kpis
                items={[
                  { label: CHART_LEGEND.value, value: f1(last(s)?.value), unit: "m³/h" },
                  { label: CHART_LEGEND.normal, value: f1(last(s)?.normal), unit: "m³/h" },
                ]}
              />
              <SeriesChart
                series={s}
                height={220}
                eventCodes={codes}
                markTs={a.leak_started_at}
                ariaLabel="Lưu lượng 15 phút"
              />
              <SeriesLegend series={s} />
            </>
          )}
        </QueryState>
      </Card>
    </>
  )
}
