// audit/dealerAudit/dashboard/DonutChart.tsx
//
// Dependency-free donut: one stroked circle per slice, sized with
// stroke-dasharray. The legend sits below the ring and carries the label,
// percent and count, so colour is never the only signal. Percentages use
// largest remainder, so the legend always adds up to 100.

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

// Drawn in a 160-unit box and scaled down by the wrapper (size-35 = 8.75rem).
// The stroke is thick, like the reference design, so the ring reads as a band.
const SIZE = 160;
const STROKE = 24;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Small gap between neighbouring segments, in SVG units. Set to 0 to remove. */
const GAP = 3;

/**
 * Whole-number percentages that always sum to 100 (largest remainder).
 * Plain rounding can give 99 or 101 across several slices.
 */
export const toWholePercents = (values: readonly number[]): number[] => {
	const total = values.reduce((sum, value) => sum + value, 0);
	if (total <= 0) return values.map(() => 0);

	const exact = values.map((value) => (value / total) * 100);
	const whole = exact.map((value) => Math.floor(value));
	let remaining = 100 - whole.reduce((sum, value) => sum + value, 0);

	const byRemainder = exact
		.map((value, index) => ({ index, rest: value - whole[index] }))
		.sort((a, b) => b.rest - a.rest);

	for (const { index } of byRemainder) {
		if (remaining <= 0) break;
		whole[index] += 1;
		remaining -= 1;
	}
	return whole;
};

export default function DonutChart({
	slices,
	centerValue,
	centerLabel,
	ariaLabel,
	emptyLabel,
}: DonutChartProps) {
	const plotted = slices.filter((slice) => slice.value > 0);
	const total = plotted.reduce((sum, slice) => sum + slice.value, 0);
	const shares = toWholePercents(slices.map((slice) => slice.value));

	const described = plotted
		.map((slice) => `${slice.label} ${slice.value}`)
		.join(", ");
	const spokenTotal =
		total > 0
			? `${ariaLabel}: ${described}. Total ${total}.`
			: `${ariaLabel}: ${emptyLabel}`;

	// Gaps only make sense when more than one segment is drawn.
	const gap = plotted.length > 1 ? GAP : 0;
	let start = 0;
	const arcs = plotted.map((slice) => {
		const span = (slice.value / total) * CIRCUMFERENCE;
		const length = Math.max(span - gap, 0);
		const arc = {
			key: slice.key,
			color: slice.color,
			dashArray: `${length} ${CIRCUMFERENCE - length}`,
			// Start each arc half a gap in, so the gap is centred on the boundary.
			dashOffset: -(start + gap / 2),
		};
		start += span;
		return arc;
	});

	return (
		<div className="flex flex-col items-center gap-4">
			<div className="relative size-50 shrink-0">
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
						style={{ stroke: "var(--color-bg-muted)" }}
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
				<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-tight">
					<span className="text-lg font-bold tabular-nums text-fg">
						{centerValue}
					</span>
					<span className="text-xs text-fg-secondary">{centerLabel}</span>
				</div>
			</div>

			{total > 0 ? (
				<ul
					className="mx-auto flex w-full max-w-[18rem] flex-col gap-2.5"
					aria-label={ariaLabel}
				>
					{slices.map((slice, index) => (
						<li
							key={slice.key}
							className="grid grid-cols-[auto_minmax(0,1fr)_3rem_2.5rem] items-center gap-x-3"
						>
							<span
								aria-hidden="true"
								className="size-2.5 rounded-sm"
								style={{ backgroundColor: slice.color }}
							/>
							<span
								className="min-w-0 truncate text-sm text-fg-secondary"
								title={slice.label}
							>
								{slice.label}
							</span>
							<span className="text-right text-sm font-semibold tabular-nums text-fg">
								{shares[index]}%
							</span>
							<span className="text-right text-xs tabular-nums text-fg-muted">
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
