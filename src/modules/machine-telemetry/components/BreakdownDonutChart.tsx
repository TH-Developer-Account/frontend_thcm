// modules/machine-telemetry/components/BreakdownDonutChart.tsx
//
// One reusable donut for any "count per category" breakdown — used twice
// on the Business Partner Analytics page (model breakdown, activity
// status breakdown) rather than building two near-identical chart
// components. Deliberately generic (label/count pairs in, nothing BP- or
// model- or activity-specific inside it) so a third breakdown later reuses
// it too instead of a third copy.
//
// Categorical color: fixed order from UtilizationChart's SERIES_COLORS,
// same reasoning as that chart — color follows the category's position in
// the (caller-sorted) data, never reassigned when the data changes, and
// never cycled past the fixed set. A 5th+ category folds into "Other"
// rather than generating a new hue, per the dataviz skill's categorical
// rule.
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

import { SERIES_COLORS } from "./UtilizationChart";

const MAX_DIRECT_CATEGORIES = SERIES_COLORS.length;
const OTHER_COLOR = "var(--color-text-muted)";

export type BreakdownDonutDatum = {
  label: string;
  count: number;
};

type BreakdownDonutChartProps = {
  data: BreakdownDonutDatum[];
  emptyMessage?: string;
};

// Caller-sorted data (both getKpisAndModelBreakdown's modelBreakdown and
// getActivityStatusBreakdown's statusBreakdown already come back sorted
// descending by count from the backend) is folded into "Other" past the
// fixed color count — this never re-sorts, so a filter that changes which
// categories are present doesn't repaint survivors into new colors.
function foldIntoOther(data: BreakdownDonutDatum[]): BreakdownDonutDatum[] {
  if (data.length <= MAX_DIRECT_CATEGORIES) return data;

  const direct = data.slice(0, MAX_DIRECT_CATEGORIES - 1);
  const otherCount = data
    .slice(MAX_DIRECT_CATEGORIES - 1)
    .reduce((sum, item) => sum + item.count, 0);

  return [...direct, { label: "Other", count: otherCount }];
}

export function BreakdownDonutChart({
  data,
  emptyMessage = "No data for this period.",
}: BreakdownDonutChartProps) {
  const chartData = foldIntoOther(data);
  const hasData = chartData.some((item) => item.count > 0);

  if (!hasData) {
    return <p className="machine-telemetry-chart-empty">{emptyMessage}</p>;
  }

  return (
    <div className="machine-telemetry-chart">
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie
            data={chartData}
            dataKey="count"
            nameKey="label"
            innerRadius="55%"
            outerRadius="80%"
            paddingAngle={2}
          >
            {chartData.map((item, index) => (
              <Cell
                key={item.label}
                fill={
                  item.label === "Other"
                    ? OTHER_COLOR
                    : SERIES_COLORS[index % SERIES_COLORS.length]
                }
                stroke="var(--color-bg-surface)"
                strokeWidth={2}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--color-bg-surface)",
              border: "1px solid var(--color-border-default)",
            }}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export default BreakdownDonutChart;
