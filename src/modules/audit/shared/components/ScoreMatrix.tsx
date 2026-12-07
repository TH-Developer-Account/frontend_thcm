// modules/audit/shared/checklist/ScoreMatrix.tsx
//
// Shared scoring matrix: one row per section (or any grouping) with the
// dealer score, the reviewer score and the final score side by side.
// Used by Dealer Audit today; Factory Audit can pass the same rows.
//
// Domain-free on purpose — callers map their own data into ScoreMatrixRow
// and pass the (already translated) labels. Nothing here knows a status.
//
//  • Desktop / tablet: a real <table> (screen-reader friendly).
//  • Mobile: stacked cards, because a 5-column table is unreadable at 360px.
//  • Never colour-only: a drop is also shown as "−1" with an arrow icon.

import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { useId } from "react";

export interface ScoreMatrixRow {
	id: string;
	label: string;
	/** null = not scored yet / not visible to this user. */
	dealerScore: number | null;
	reviewerScore: number | null;
	finalScore: number | null;
	maxScore: number;
}

export interface ScoreMatrixLabels {
	caption: string;
	section: string;
	dealer: string;
	reviewer: string;
	final: string;
	total: string;
	/** "{points} points lower than the dealer" — {points} is replaced. */
	lowerBy: string;
	higherBy: string;
	same: string;
	notScored: string;
}

export interface ScoreMatrixProps {
	rows: readonly ScoreMatrixRow[];
	labels: ScoreMatrixLabels;
	/** Dealers must not see reviewer scores; hide the column for them. */
	showReviewer?: boolean;
	showFinal?: boolean;
	showTotal?: boolean;
	className?: string;
}

const sum = (values: ReadonlyArray<number | null>): number | null => {
	const present = values.filter((value): value is number => value !== null);
	return present.length === 0 ? null : present.reduce((a, b) => a + b, 0);
};

const percent = (score: number | null, max: number): number =>
	score === null || max <= 0 ? 0 : Math.min(100, Math.round((score / max) * 100));

const fill = (template: string, points: number): string =>
	template.replace("{points}", String(points));

export function Delta({
	from,
	to,
	labels,
}: {
	from: number | null;
	to: number | null;
	labels: ScoreMatrixLabels;
}) {
	if (from === null || to === null) return null;
	const diff = to - from;
	if (diff === 0) {
		return (
			<span className="inline-flex items-center gap-1 text-xs text-fg-muted">
				<Minus size={12} aria-hidden="true" />
				<span className="sr-only">{labels.same}</span>
			</span>
		);
	}
	const lower = diff < 0;
	const points = Math.abs(diff);
	return (
		<span
			className={
				lower
					? "inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums text-caution-text"
					: "inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums text-positive-text"
			}
		>
			{lower ? (
				<ArrowDown size={12} aria-hidden="true" />
			) : (
				<ArrowUp size={12} aria-hidden="true" />
			)}
			<span aria-hidden="true">{lower ? `−${points}` : `+${points}`}</span>
			<span className="sr-only">
				{fill(lower ? labels.lowerBy : labels.higherBy, points)}
			</span>
		</span>
	);
}

export function ScoreCell({
	score,
	max,
	labels,
}: {
	score: number | null;
	max: number;
	labels: ScoreMatrixLabels;
}) {
	if (score === null) {
		return <span className="text-fg-muted">{labels.notScored}</span>;
	}
	return (
		<span className="tabular-nums">
			<span className="font-semibold text-fg">{score}</span>
			<span className="text-fg-muted">/{max}</span>
		</span>
	);
}

export default function ScoreMatrix({
	rows,
	labels,
	showReviewer = true,
	showFinal = true,
	showTotal = true,
	className = "",
}: ScoreMatrixProps) {
	const captionId = useId();
	const totalMax = rows.reduce((acc, row) => acc + row.maxScore, 0);
	const total = {
		dealer: sum(rows.map((row) => row.dealerScore)),
		reviewer: sum(rows.map((row) => row.reviewerScore)),
		final: sum(rows.map((row) => row.finalScore)),
	};
	const resolvedFinal = (row: ScoreMatrixRow): number | null => row.finalScore;

	return (
		<div className={className}>
			<p id={captionId} className="sr-only">
				{labels.caption}
			</p>

			{/* Tablet / desktop */}
			<div className="hidden overflow-x-auto md:block">
				<table className="w-full text-sm" aria-labelledby={captionId}>
					<thead>
						<tr className="bg-surface-muted text-left text-xs text-fg-label">
							<th scope="col" className="px-3 py-2 font-semibold">
								{labels.section}
							</th>
							<th scope="col" className="px-3 py-2 text-right font-semibold">
								{labels.dealer}
							</th>
							{showReviewer ? (
								<th scope="col" className="px-3 py-2 text-right font-semibold">
									{labels.reviewer}
								</th>
							) : null}
							{showFinal ? (
								<th scope="col" className="px-3 py-2 text-right font-semibold">
									{labels.final}
								</th>
							) : null}
						</tr>
					</thead>
					<tbody>
						{rows.map((row) => (
							<tr key={row.id} className="border-t border-line">
								<th
									scope="row"
									className="px-3 py-2 text-left font-normal break-words text-fg"
								>
									{row.label}
								</th>
								<td className="px-3 py-2 text-right">
									<ScoreCell score={row.dealerScore} max={row.maxScore} labels={labels} />
								</td>
								{showReviewer ? (
									<td className="px-3 py-2 text-right">
										<span className="inline-flex items-center justify-end gap-2">
											<Delta from={row.dealerScore} to={row.reviewerScore} labels={labels} />
											<ScoreCell score={row.reviewerScore} max={row.maxScore} labels={labels} />
										</span>
									</td>
								) : null}
								{showFinal ? (
									<td className="px-3 py-2 text-right">
										<ScoreCell score={resolvedFinal(row)} max={row.maxScore} labels={labels} />
									</td>
								) : null}
							</tr>
						))}
					</tbody>
					{showTotal ? (
						<tfoot>
							<tr className="border-t-2 border-line-strong bg-surface-muted font-semibold">
								<th scope="row" className="px-3 py-2 text-left text-fg">
									{labels.total}
								</th>
								<td className="px-3 py-2 text-right">
									<ScoreCell score={total.dealer} max={totalMax} labels={labels} />
								</td>
								{showReviewer ? (
									<td className="px-3 py-2 text-right">
										<span className="inline-flex items-center justify-end gap-2">
											<Delta from={total.dealer} to={total.reviewer} labels={labels} />
											<ScoreCell score={total.reviewer} max={totalMax} labels={labels} />
										</span>
									</td>
								) : null}
								{showFinal ? (
									<td className="px-3 py-2 text-right">
										<ScoreCell score={total.final} max={totalMax} labels={labels} />
									</td>
								) : null}
							</tr>
						</tfoot>
					) : null}
				</table>
			</div>

			{/* Mobile */}
			<ul className="space-y-2 md:hidden" aria-labelledby={captionId}>
				{rows.map((row) => (
					<li
						key={row.id}
						className="rounded-lg border border-line bg-surface p-3 shadow-sm"
					>
						<p className="mb-2 break-words text-sm font-medium text-fg">{row.label}</p>
						<dl className="grid grid-cols-3 gap-2 text-center text-xs">
							<div>
								<dt className="font-medium text-fg-secondary">{labels.dealer}</dt>
								<dd className="mt-0.5 text-sm">
									<ScoreCell score={row.dealerScore} max={row.maxScore} labels={labels} />
								</dd>
							</div>
							{showReviewer ? (
								<div>
									<dt className="font-medium text-fg-secondary">{labels.reviewer}</dt>
									<dd className="mt-0.5 flex items-center justify-center gap-1 text-sm">
										<ScoreCell score={row.reviewerScore} max={row.maxScore} labels={labels} />
										<Delta from={row.dealerScore} to={row.reviewerScore} labels={labels} />
									</dd>
								</div>
							) : null}
							{showFinal ? (
								<div>
									<dt className="font-medium text-fg-secondary">{labels.final}</dt>
									<dd className="mt-0.5 text-sm">
										<ScoreCell score={resolvedFinal(row)} max={row.maxScore} labels={labels} />
									</dd>
								</div>
							) : null}
						</dl>
						<div
							className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"
							role="presentation"
						>
							<div
								className="h-full bg-accent"
								style={{
									width: `${percent(
										resolvedFinal(row) ?? row.reviewerScore ?? row.dealerScore,
										row.maxScore,
									)}%`,
								}}
							/>
						</div>
					</li>
				))}
				{showTotal ? (
					<li className="rounded-lg border border-line-strong bg-surface-muted p-3 text-sm font-semibold text-fg">
						<div className="flex items-center justify-between gap-2">
							<span>{labels.total}</span>
							<span className="tabular-nums">
								{(showFinal ? total.final : null) ??
									(showReviewer ? total.reviewer : null) ??
									total.dealer ??
									"—"}
								/{totalMax}
							</span>
						</div>
					</li>
				) : null}
			</ul>
		</div>
	);
}
