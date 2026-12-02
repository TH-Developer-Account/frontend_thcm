// modules/audit/dealerAudit/dashboard/components/DonutChart.tsx
//
// Dependency-free donut: one stroked circle per slice, sized with
// stroke-dasharray. The legend carries the label, percent and count, so
// colour is never the only signal.

export interface DonutSlice {
	key: string;
	label: string;
	value: number;
	/** Hex, because SVG strokes need a literal colour. */
	color: string;
}

interface DonutChartProps {
	slices: readonly DonutSlice[];
	/** Shown in the middle, e.g. the total. Pass "—" while loading. */
	centerValue: string;
	centerLabel: string;
	/** Spoken description. The component appends each slice's count and the total. */
	ariaLabel: string;
	/** Shown in place of the legend when there is nothing to plot. */
	emptyLabel: string;
}

const SIZE = 160;
const STROKE = 22;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const TRACK_HEX = "#e2e8f0";

const percentOf = (value: number, total: number): number =>
	total > 0 ? Math.round((value / total) * 100) : 0;

export default function DonutChart({
	slices,
	centerValue,
	centerLabel,
	ariaLabel,
	emptyLabel,
}: DonutChartProps) {
	const plotted = slices.filter((slice) => slice.value > 0);
	const total = plotted.reduce((sum, slice) => sum + slice.value, 0);

	const described = plotted
		.map((slice) => `${slice.label} ${slice.value}`)
		.join(", ");
	const spokenTotal =
		total > 0 ? `${ariaLabel}: ${described}. Total ${total}.` : `${ariaLabel}: ${emptyLabel}`;

	let offset = 0;
	const arcs = plotted.map((slice) => {
		const length = (slice.value / total) * CIRCUMFERENCE;
		const arc = {
			key: slice.key,
			color: slice.color,
			dashArray: `${length} ${CIRCUMFERENCE - length}`,
			dashOffset: -offset,
		};
		offset += length;
		return arc;
	});

	return (
		<div className="flex flex-col gap-4 sm:flex-row sm:items-center">
			<div className="relative mx-auto h-40 w-40 shrink-0">
				<svg
					viewBox={`0 0 ${SIZE} ${SIZE}`}
					width="100%"
					height="100%"
					role="img"
					aria-label={spokenTotal}
				>
					<circle
						cx={SIZE / 2}
						cy={SIZE / 2}
						r={RADIUS}
						fill="none"
						stroke={TRACK_HEX}
						strokeWidth={STROKE}
					/>
					{arcs.map((arc) => (
						<circle
							key={arc.key}
							cx={SIZE / 2}
							cy={SIZE / 2}
							r={RADIUS}
							fill="none"
							stroke={arc.color}
							strokeWidth={STROKE}
							strokeDasharray={arc.dashArray}
							strokeDashoffset={arc.dashOffset}
							transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
						/>
					))}
				</svg>
				<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
					<span className="text-2xl font-bold tabular-nums text-fg">
						{centerValue}
					</span>
					<span className="text-xs text-fg-secondary">{centerLabel}</span>
				</div>
			</div>

			{total > 0 ? (
				<ul className="min-w-0 flex-1 space-y-2 text-sm" aria-label={ariaLabel}>
					{slices.map((slice) => (
						<li
							key={slice.key}
							className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-3"
						>
							<span
								className="size-2.5 rounded-full"
								style={{ backgroundColor: slice.color }}
							/>
							<span className="min-w-0 break-words text-fg-label">
								{slice.label}
							</span>
							<span className="tabular-nums text-fg-secondary">
								{percentOf(slice.value, total)}%
							</span>
							<span className="w-8 text-right font-semibold tabular-nums text-fg">
								{slice.value}
							</span>
						</li>
					))}
				</ul>
			) : (
				<p className="text-sm text-fg-secondary">{emptyLabel}</p>
			)}
		</div>
	);
}
