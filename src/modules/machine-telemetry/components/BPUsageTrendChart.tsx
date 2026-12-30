// modules/machine-telemetry/components/BPUsageTrendChart.tsx
//
// One blended line per Business Partner: SUM(dailyOperationHrs) across
// all of that BP's machines, per day — confirmed with the team as "one
// line for this BP", not one line per machine (that's UtilizationChart's
// job) and not an aggregate across every BP. Single series, so no
// Legend/color-assignment logic to speak of — reuses UtilizationChart's
// SERIES_COLORS[0] token rather than inventing a new color for a chart
// that only ever draws one line, same axis/tooltip/grid conventions as
// that chart for visual consistency across the module.
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { SERIES_COLORS } from "./UtilizationChart";
import type { BPUsageTrendPoint } from "../types/machineTelemetry.types";

type BPUsageTrendChartProps = {
  points: BPUsageTrendPoint[];
};

export function BPUsageTrendChart({ points }: BPUsageTrendChartProps) {
  return (
    <div className="machine-telemetry-chart">
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={points}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--color-border-default)"
          />
          <XAxis dataKey="date" stroke="var(--color-text-muted)" />
          <YAxis
            stroke="var(--color-text-muted)"
            label={{
              value: "Hours/day (fleet total)",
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
          <Line
            type="monotone"
            dataKey="totalDailyOperationHrs"
            name="Fleet daily operating hours"
            stroke={SERIES_COLORS[0]}
            strokeWidth={2}
            dot={false}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default BPUsageTrendChart;
