// modules/audit/shared/components/DonutChart.tsx
//
// Dependency-free donut: one stroked circle per slice, sized with
// stroke-dasharray. The legend sits below the ring and carries the label,
// percent and count, so colour is never the only signal. Percentages use
// largest remainder, so the legend always adds up to 100.
//
// Export: when `exportLabels` is passed, the chart can be copied to the
// clipboard or downloaded as a PNG. The export is drawn from the same data as
// the screen (title, ring, centre value and legend), so it does not depend on
// the page's CSS or fonts.

import { Copy, Download } from "lucide-react";
import { useState } from "react";

import Button from "../../../../components/common/Button";

export interface DonutSlice {
	key: string;
	label: string;
	value: number;
	/** Hex, because SVG strokes need a literal colour. */
	color: string;
}

export interface DonutExportLabels {
	copy: string;
	download: string;
	copied: string;
	failed: string;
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
	/** When set, Copy and Download buttons are shown under the chart. */
	exportLabels?: DonutExportLabels;
}

// Drawn in a 160-unit box and scaled down by the wrapper (size-35 = 8.75rem).
// The stroke is thick, like the reference design, so the ring reads as a band.
const SIZE = 160;
const STROKE = 24;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Small gap between neighbouring segments, in SVG units. Set to 0 to remove. */
const GAP = 3;

// Export layout, in pixels.
const EXPORT_WIDTH = 360;
const EXPORT_RING_SCALE = 1.125;
const EXPORT_RING_TOP = 44;
const EXPORT_LEGEND_TOP = 250;
const EXPORT_ROW = 24;
const EXPORT_SCALE = 2;
const FONT = "Helvetica, Arial, sans-serif";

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

/** Arc geometry shared by the screen and the export. */
const buildArcs = (slices: readonly DonutSlice[]) => {
	const plotted = slices.filter((slice) => slice.value > 0);
	const total = plotted.reduce((sum, slice) => sum + slice.value, 0);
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
	return { plotted, total, arcs };
};

const escapeXml = (value: string): string =>
	value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");

/** The chart as a standalone SVG: title, ring, centre value and legend. */
export function donutSvg({
	title,
	slices,
	centerValue,
	centerLabel,
	emptyLabel,
}: Pick<DonutChartProps, "slices" | "centerValue" | "centerLabel"> & {
	title: string;
	emptyLabel: string;
}): { markup: string; width: number; height: number } {
	const { plotted, total, arcs } = buildArcs(slices);
	const shares = toWholePercents(slices.map((slice) => slice.value));
	const ringSize = SIZE * EXPORT_RING_SCALE;
	const centre = EXPORT_WIDTH / 2;
	const ringCentre = EXPORT_RING_TOP + ringSize / 2;
	const legendRows = total > 0 ? plotted.length : 0;
	const height = EXPORT_LEGEND_TOP + Math.max(legendRows, 1) * EXPORT_ROW + 16;

	const legend =
		total > 0
			? slices
					.map((slice, index) => {
						const y = EXPORT_LEGEND_TOP + index * EXPORT_ROW;
						return [
							`<rect x="24" y="${y - 10}" width="10" height="10" rx="2" fill="${slice.color}"/>`,
							`<text x="42" y="${y}" font-size="13" fill="#4b5563">${escapeXml(slice.label)}</text>`,
							`<text x="280" y="${y}" font-size="13" font-weight="700" text-anchor="end" fill="#111827">${shares[index]}%</text>`,
							`<text x="344" y="${y}" font-size="12" text-anchor="end" fill="#6b7280">${slice.value}</text>`,
						].join("");
					})
					.join("")
			: `<text x="${centre}" y="${EXPORT_LEGEND_TOP}" font-size="13" text-anchor="middle" fill="#4b5563">${escapeXml(emptyLabel)}</text>`;

	const ring = [
		`<circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${RADIUS}" fill="none" stroke="#e5e7eb" stroke-width="${STROKE}"/>`,
		...arcs.map(
			(arc) =>
				`<circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${RADIUS}" fill="none" stroke="${arc.color}" stroke-width="${STROKE}" stroke-dasharray="${arc.dashArray}" stroke-dashoffset="${arc.dashOffset}" transform="rotate(-90 ${SIZE / 2} ${SIZE / 2})"/>`,
		),
	].join("");

	const markup = [
		`<svg xmlns="http://www.w3.org/2000/svg" width="${EXPORT_WIDTH}" height="${height}" viewBox="0 0 ${EXPORT_WIDTH} ${height}" font-family="${FONT}">`,
		`<rect width="100%" height="100%" fill="#ffffff"/>`,
		`<text x="16" y="24" font-size="15" font-weight="700" fill="#111827">${escapeXml(title)}</text>`,
		`<g transform="translate(${centre - ringSize / 2} ${EXPORT_RING_TOP}) scale(${EXPORT_RING_SCALE})">${ring}</g>`,
		`<text x="${centre}" y="${ringCentre + 4}" font-size="22" font-weight="700" text-anchor="middle" fill="#111827">${escapeXml(centerValue)}</text>`,
		`<text x="${centre}" y="${ringCentre + 22}" font-size="12" text-anchor="middle" fill="#6b7280">${escapeXml(centerLabel)}</text>`,
		legend,
		`</svg>`,
	].join("");

	return { markup, width: EXPORT_WIDTH, height };
}

/** Draws the SVG to a PNG blob, at twice the on-screen size for sharp text. */
const svgToPng = (svg: { markup: string; width: number; height: number }) =>
	new Promise<Blob>((resolve, reject) => {
		const image = new Image();
		image.onload = () => {
			const canvas = document.createElement("canvas");
			canvas.width = svg.width * EXPORT_SCALE;
			canvas.height = svg.height * EXPORT_SCALE;
			const context = canvas.getContext("2d");
			if (!context) {
				reject(new Error("Canvas is not available"));
				return;
			}
			context.fillStyle = "#ffffff";
			context.fillRect(0, 0, canvas.width, canvas.height);
			context.drawImage(image, 0, 0, canvas.width, canvas.height);
			canvas.toBlob((blob) => {
				if (blob) resolve(blob);
				else reject(new Error("PNG export failed"));
			}, "image/png");
		};
		image.onerror = () => reject(new Error("SVG could not be drawn"));
		image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.markup)}`;
	});

const fileName = (title: string): string =>
	`${
		title
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "") || "chart"
	}.png`;

export default function DonutChart({
	slices,
	centerValue,
	centerLabel,
	ariaLabel,
	emptyLabel,
	exportLabels,
}: DonutChartProps) {
	const [exportState, setExportState] = useState<"idle" | "copied" | "failed">(
		"idle",
	);
	const { plotted, total, arcs } = buildArcs(slices);
	const shares = toWholePercents(slices.map((slice) => slice.value));

	const described = plotted
		.map((slice) => `${slice.label} ${slice.value}`)
		.join(", ");
	const spokenTotal =
		total > 0
			? `${ariaLabel}: ${described}. Total ${total}.`
			: `${ariaLabel}: ${emptyLabel}`;

	const renderPng = () =>
		svgToPng(
			donutSvg({
				title: ariaLabel,
				slices,
				centerValue,
				centerLabel,
				emptyLabel,
			}),
		);

	const handleCopy = async () => {
		try {
			const blob = await renderPng();
			await navigator.clipboard.write([
				new ClipboardItem({ "image/png": blob }),
			]);
			setExportState("copied");
		} catch {
			setExportState("failed");
		}
	};

	const handleDownload = async () => {
		try {
			const blob = await renderPng();
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = fileName(ariaLabel);
			document.body.appendChild(link);
			link.click();
			link.remove();
			URL.revokeObjectURL(url);
			setExportState("idle");
		} catch {
			setExportState("failed");
		}
	};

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

			{exportLabels ? (
				<div className="no-print flex flex-wrap items-center justify-end gap-2 w-full">
					<Button
						type="button"
						isTooltip={exportLabels.copy}
						Icon={Copy}
						appearance="icon"
						variant="outline"
						size="sm"
						disabled={total === 0}
						onClick={handleCopy}
					/>
					<Button
						type="button"
						isTooltip={exportLabels.download}
						Icon={Download}
						appearance="icon"
						variant="outline"
						size="sm"
						disabled={total === 0}
						onClick={handleDownload}
					/>
					<span
						role="status"
						aria-live="polite"
						className="text-xs text-fg-secondary"
					>
						{exportState === "copied"
							? exportLabels.copied
							: exportState === "failed"
								? exportLabels.failed
								: ""}
					</span>
				</div>
			) : null}
		</div>
	);
}
