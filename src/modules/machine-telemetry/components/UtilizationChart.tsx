// modules/machine-telemetry/components/UtilizationChart.tsx
//
// One axis only (dailyOperationHrs) — hmr is a different, much larger
// magnitude (cumulative lifetime hours vs. a daily figure), so it's never
// plotted as a second y-axis here (the dataviz skill's no-dual-axis rule —
// two measures of different scale get two charts, not two axes on one).
// hmr stays visible per-point via the chart's own tooltip instead.
//
// Categorical color is assigned in FIXED order by comparison slot, reusing
// existing design-system tokens rather than inventing a new chart palette —
// capped at MAX_COMPARED_MACHINES so a 5th selection is dropped instead of
// cycling colors (a cycled color would mean two different machines sharing
// one line color, which breaks "color follows the entity").
//
// SERIES_COLORS is exported so other machine-telemetry charts (e.g.
// BreakdownDonutChart) draw from the exact same fixed-order palette
// rather than each defining their own — one categorical color set for
// this module, not a parallel copy per chart.
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { MachineUtilization } from "../types/machineTelemetry.types";

export const MAX_COMPARED_MACHINES = 4;

// Fixed order — never cycled. Each slot is an existing token from the
// design system (styles/color.css's brand ramp, plus the two metric
// tokens MetricCard already uses), not a new hardcoded hex.
export const SERIES_COLORS = [
  "var(--color-brand-600)",
  "var(--color-metric-teal)",
  "var(--color-metric-purple)",
  "var(--color-info)",
] as const;

type UtilizationChartProps = {
  machines: MachineUtilization[];
};

type ChartPoint = { date: string } & Record<string, number | null | string>;

// Recharts wants one array of {date, <machineSerial>: value, ...} points,
// not the per-machine series arrays the API returns — this is the one
// place that reshapes for the chart; nothing else in this module needs
// the merged shape.
function mergeSeriesByDate(machines: MachineUtilization[]): ChartPoint[] {
  const pointsByDate = new Map<string, ChartPoint>();

  for (const machine of machines) {
    for (const point of machine.series) {
      const existing = pointsByDate.get(point.date) ?? { date: point.date };
      existing[machine.machineSerialNumber] = point.dailyOperationHrs;
      pointsByDate.set(point.date, existing);
    }
  }

  return [...pointsByDate.values()].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function UtilizationChart({ machines }: UtilizationChartProps) {
  const compared = machines.slice(0, MAX_COMPARED_MACHINES);
  const chartData = mergeSeriesByDate(compared);

  return (
    <div className="machine-telemetry-chart">
      <ResponsiveContainer width="100%" height={360}>
        <LineChart data={chartData}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--color-border-default)"
          />
          <XAxis dataKey="date" stroke="var(--color-text-muted)" />
          <YAxis
            stroke="var(--color-text-muted)"
            label={{
              value: "Hours/day",
              angle: -90,
              position: "insideLeft",
              fill: "var(--color-text-muted)",
            }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--color-bg-surface)",
              border: "1px solid var(--color-border-default)",
            }}
          />
          {/* Legend only once there's more than one series to disambiguate —
              a single line is already named by the page heading/picker. */}
          {compared.length > 1 ? <Legend /> : null}
          {compared.map((machine, index) => (
            <Line
              key={machine.machineSerialNumber}
              type="monotone"
              dataKey={machine.machineSerialNumber}
              name={`${machine.machineSerialNumber}${
                machine.modelName ? ` (${machine.modelName})` : ""
              }`}
              stroke={SERIES_COLORS[index]}
              strokeWidth={2}
              dot={false}
              connectNulls={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default UtilizationChart;
