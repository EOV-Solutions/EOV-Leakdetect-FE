/**
 * Áp lực của mọi đồng hồ trong một DMA trên cùng một trục (màn Bản đồ /map, khung DMA, tab Đồng hồ). Mỗi đồng hồ một đường.
 * Bấm tên đồng hồ: đường đó nổi, các đường khác xám. Nhiều đồng hồ quá số màu thì luôn một đường nổi, đầu tiên là
 * đồng hồ có áp lực thấp nhất.
 */

import { useMemo, useState } from "react"
import { useReadingsOf } from "@/api/queries"
import type { Meter } from "@/api/types"
import { SeriesChart } from "@/components/SeriesChart"
import { f2, fDateTime } from "@/core/format"
import { NETWORK } from "@/core/labels"
import { ChartCard, Waiting } from "./card"
import type { Range } from "./charts"
import { onReadingFrames, readingSeries, useShown } from "./grid"
import { PanelKpis } from "./PanelKpis"
import { METER_HUES } from "./parts"

const TITLE = NETWORK.pressures
const H = 230
const FAINT = "color-mix(in srgb,var(--mute) 38%,var(--panel))"

export function PressureLinesCard({ meters, r, colors }: { meters: Meter[]; r: Range; colors: Map<string, string> }) {
  const codes = useMemo(() => meters.map((m) => m.meter_code), [meters])
  const q = useReadingsOf(codes, r.from, r.to)
  const shown = useShown(q, r)
  const [picked, setPicked] = useState<string | null>(null)
  if (!meters.length) return null
  if (q.isPending) return <Waiting title={TITLE} height={H} />
  if (q.isError)
    return (
      <ChartCard title={TITLE}>
        <div className="empty">Không tải được dữ liệu</div>
      </ChartCard>
    )

  const pick = (k: "p_min" | "p_max", sign: 1 | -1) =>
    q.stats.reduce(
      (a, s, i) => (s?.[k] != null && (a < 0 || (s[k] as number) * sign > (q.stats[a]?.[k] as number) * sign) ? i : a),
      -1,
    )
  const lo = pick("p_min", -1)
  const hi = pick("p_max", 1)
  const kpi = (label: string, i: number, k: "p_min" | "p_max") => ({
    label,
    value: f2(q.stats[i]?.[k]),
    unit: "m",
    sub: i < 0 ? undefined : fDateTime(q.stats[i]?.[`${k}_at`]),
    of: i < 0 || meters.length < 2 ? undefined : meters[i].name,
  })

  const chosen = meters.findIndex((m) => m.meter_code === picked)
  const focus = chosen >= 0 ? chosen : meters.length > METER_HUES ? Math.max(0, lo) : -1
  const own = (i: number) => (i < METER_HUES ? (colors.get(meters[i].meter_code) ?? "var(--ink)") : "var(--ink)")
  const color = (i: number) => (focus < 0 || focus === i ? own(i) : FAINT)
  const lines = q.rows.map((rows) => readingSeries(onReadingFrames(rows, shown.fromMs, shown.toMs), "p"))
  // Đường chính vẽ sau cùng nên nằm trên các đường khác.
  const main = Math.max(0, focus)
  return (
    <ChartCard
      title={TITLE}
      busy={q.isPlaceholderData}
      stats={<PanelKpis brief items={[kpi("Áp lực thấp nhất", lo, "p_min"), kpi("Áp lực cao nhất", hi, "p_max")]} />}
    >
      {meters.length > 1 && (
        <div className="mpick">
          {meters.map((m, i) => (
            <button
              key={m.meter_code}
              type="button"
              aria-pressed={focus === i}
              onClick={() => setPicked(chosen === i ? null : m.meter_code)}
            >
              <i style={{ background: color(i) }} />
              {m.name}
            </button>
          ))}
        </div>
      )}
      <SeriesChart
        series={lines[main]}
        height={H}
        grow
        plain
        peers
        valueLabel={meters[main].name}
        valueColor={color(main)}
        extraLines={meters.flatMap((m, i) =>
          i === main
            ? []
            : [{ id: m.meter_code, name: m.name, values: lines[i].points.map((p) => p.value), color: color(i) }],
        )}
        ariaLabel={TITLE}
      />
    </ChartCard>
  )
}
