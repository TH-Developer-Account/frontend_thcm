// modules/audit/dealerAudit/cycle/components/AuditReviewSections.tsx
//
// Read-only building blocks shared by the status, review-summary, approval
// and report pages, so every screen shows scores, score changes and
// deficiencies the same way.

import { ArrowDown, Camera, ChevronDown, Download } from "lucide-react";
import { useMemo, useState } from "react";

import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { Modal } from "../../../../components/common/Modal";
import {
	downloadPhoto,
	ZoomableImage,
} from "../../shared/components/EvidenceCaptureField";
import GeoLocationLink from "../../shared/components/GeoLocationLink";
import ScoreMatrix, {
	Delta,
	ScoreCell,
	type ScoreMatrixLabels,
} from "../../shared/components/ScoreMatrix";
import { resolveFinalItemScore } from "../../shared/execution/audit-execution.utils.ts";
import type {
	AuditChecklistItem,
	AuditChecklistSection,
	AuditItemEvidence,
} from "../../shared/execution/audit-execution.types.ts";
import {
	dealerCycleContent as content,
	formatCycleMessage as format,
} from "../content/dealer-cycle.content.ts";
import {
	buildScoreMatrixRows,
	getDeficiencies,
	getScoreDrops,
} from "../utils/dealer-cycle.logic.ts";

const matrixLabels: ScoreMatrixLabels = content.scoreMatrix;
const text = content.review;

/** Amber chip used for "score lowered" and "needs improvement" values. */
const CAUTION_CHIP =
	"rounded-md border border-caution-line bg-caution-bg px-2 py-0.5 text-xs font-semibold tabular-nums text-caution-text";

// ── Score overview ────────────────────────────────────────────────────

interface ScoreOverviewProps {
	sections: readonly AuditChecklistSection[];
	title: string;
	/** Dealers must not see reviewer scores. */
	showReviewer: boolean;
	showFinal: boolean;
}

export function ScoreOverview({
	sections,
	title,
	showReviewer,
	showFinal,
}: ScoreOverviewProps) {
	const rows = useMemo(() => buildScoreMatrixRows(sections), [sections]);
	// Owned here so the Expand all / Collapse all button can sit in the card header.
	const [open, setOpen] = useState<ReadonlySet<string>>(
		() => new Set(sections.slice(0, 1).map((section) => section.id)),
	);
	const allOpen = sections.length > 0 && open.size === sections.length;
	return (
		<Card
			variant="outlined"
			title={title}
			padding="compact"
			actions={
				<div className="hidden md:block">
					<Button
						type="button"
						text={allOpen ? text.collapseAll : text.expandAll}
						appearance="standard"
						variant="outline"
						size="sm"
						onClick={() =>
							setOpen(
								allOpen
									? new Set()
									: new Set(sections.map((section) => section.id)),
							)
						}
					/>
				</div>
			}
		>
			{/* Phones keep the cards; wider screens get the expandable list. */}
			<div className="md:hidden">
				<ScoreMatrix
					rows={rows}
					labels={matrixLabels}
					showReviewer={showReviewer}
					showFinal={showFinal}
					showTotal
				/>
			</div>
			<div className="hidden md:block">
				<ScoreBreakdown
					sections={sections}
					rows={rows}
					open={open}
					onOpenChange={setOpen}
					showReviewer={showReviewer}
					showFinal={showFinal}
				/>
			</div>
		</Card>
	);
}

// ── Score breakdown (web): sections that open to their items ──────────

function ScoreBreakdown({
	sections,
	rows,
	open,
	onOpenChange,
	showReviewer,
	showFinal,
}: {
	sections: readonly AuditChecklistSection[];
	rows: ReturnType<typeof buildScoreMatrixRows>;
	open: ReadonlySet<string>;
	onOpenChange: (next: ReadonlySet<string>) => void;
	showReviewer: boolean;
	showFinal: boolean;
}) {
	const toggle = (id: string): void => {
		const next = new Set(open);
		if (!next.delete(id)) next.add(id);
		onOpenChange(next);
	};

	const columns = {
		1: "grid-cols-[minmax(0,1fr)_7.5rem]",
		2: "grid-cols-[minmax(0,1fr)_7.5rem_7.5rem]",
		3: "grid-cols-[minmax(0,1fr)_7.5rem_7.5rem_7.5rem]",
	}[1 + Number(showReviewer) + Number(showFinal)];
	const totalMax = rows.reduce((acc, row) => acc + row.maxScore, 0);
	const sum = (pick: (row: (typeof rows)[number]) => number | null) => {
		const values = rows.map(pick).filter((v): v is number => v !== null);
		return values.length ? values.reduce((a, b) => a + b, 0) : null;
	};
	const total = {
		dealer: sum((row) => row.dealerScore),
		reviewer: sum((row) => row.reviewerScore),
		final: sum((row) => row.finalScore),
	};

	const scoreCells = (
		dealer: number | null,
		reviewer: number | null,
		final: number | null,
		max: number,
	) => (
		<>
			<span className="text-right">
				<ScoreCell score={dealer} max={max} labels={matrixLabels} />
			</span>
			{showReviewer ? (
				<span className="inline-flex items-center justify-end gap-2">
					<Delta from={dealer} to={reviewer} labels={matrixLabels} />
					<ScoreCell score={reviewer} max={max} labels={matrixLabels} />
				</span>
			) : null}
			{showFinal ? (
				<span className="text-right">
					<ScoreCell score={final} max={max} labels={matrixLabels} />
				</span>
			) : null}
		</>
	);

	return (
		<div className="text-sm">
			<div
				className={`grid ${columns} items-center gap-3 rounded-md bg-surface-muted px-3 py-2 text-xs font-semibold text-fg-label`}
			>
				<span>{matrixLabels.section}</span>
				<span className="text-right">{matrixLabels.dealer}</span>
				{showReviewer ? (
					<span className="text-right">{matrixLabels.reviewer}</span>
				) : null}
				{showFinal ? (
					<span className="text-right">{matrixLabels.final}</span>
				) : null}
			</div>

			<ul>
				{sections.map((section, index) => {
					const row = rows[index];
					const isOpen = open.has(section.id);
					const panelId = `score-section-${section.id}`;
					return (
						<li key={section.id} className="border-t border-line">
							<button
								type="button"
								aria-expanded={isOpen}
								aria-controls={panelId}
								onClick={() => toggle(section.id)}
								className={`grid w-full ${columns} cursor-pointer items-center gap-3 px-3 py-3 text-left hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus`}
							>
								<span className="flex min-w-0 items-center gap-2">
									<ChevronDown
										size={16}
										aria-hidden="true"
										className={`shrink-0 text-fg-secondary transition-transform ${isOpen ? "" : "-rotate-90"}`}
									/>
									<span className="min-w-0">
										<span className="block break-words font-semibold text-fg">
											{section.name}
										</span>
										<span className="block text-xs text-fg-secondary">
											{section.items.length === 1
												? text.itemCountOne
												: format(text.itemCount, {
														count: section.items.length,
													})}
										</span>
									</span>
								</span>
								{scoreCells(
									row.dealerScore,
									row.reviewerScore,
									row.finalScore,
									row.maxScore,
								)}
							</button>

							{isOpen ? (
								<ul id={panelId} className="bg-surface-muted/50 pb-1">
									{section.items.map((item) => {
										const final =
											item.isScored &&
											(item.self.score !== null || item.review?.score != null)
												? resolveFinalItemScore(item).score
												: null;
										return (
											<li
												key={item.id}
												className={`grid ${columns} items-center gap-3 border-t border-line px-3 py-2 pl-10`}
											>
												<span className="min-w-0 break-words text-fg">
													<span className="text-fg-secondary">
														{item.sequence}.
													</span>{" "}
													{item.title}
												</span>
												{item.isScored ? (
													scoreCells(
														item.self.score,
														item.review?.score ?? null,
														final,
														item.maxScore,
													)
												) : (
													<span className="col-span-full text-right text-xs text-fg-secondary">
														{matrixLabels.notScored}
													</span>
												)}
											</li>
										);
									})}
								</ul>
							) : null}
						</li>
					);
				})}
			</ul>

			<div
				className={`grid ${columns} items-center gap-3 border-t-2 border-line-strong bg-surface-muted px-3 py-2 font-semibold text-fg`}
			>
				<span>{matrixLabels.total}</span>
				{scoreCells(total.dealer, total.reviewer, total.final, totalMax)}
			</div>
		</div>
	);
}

// ── Score ring ────────────────────────────────────────────────────────

export function ScoreRing({
	score,
	max,
	caption,
}: {
	score: number;
	max: number;
	/** Text under the number; defaults to "of {max}". */
	caption?: string;
}) {
	const percent = max > 0 ? Math.min(100, Math.max(0, (score / max) * 100)) : 0;
	return (
		<div
			className="relative size-32 shrink-0"
			role="img"
			aria-label={`Score ${score} out of ${max}`}
		>
			<svg viewBox="0 0 36 36" className="size-full -rotate-90">
				<circle
					cx="18"
					cy="18"
					r="15.9155"
					fill="none"
					strokeWidth="3.2"
					className="stroke-line"
				/>
				<circle
					cx="18"
					cy="18"
					r="15.9155"
					fill="none"
					strokeWidth="3.2"
					strokeLinecap="round"
					strokeDasharray={`${percent} 100`}
					className="stroke-accent"
				/>
			</svg>
			<div className="absolute inset-0 flex flex-col items-center justify-center">
				<span className="text-2xl font-bold tabular-nums text-fg">{score}</span>
				<span className="text-xs tabular-nums text-fg-secondary">
					{caption ?? `of ${max}`}
				</span>
			</div>
		</div>
	);
}

// ── Score changes ─────────────────────────────────────────────────────

interface ScoreChangeListProps {
	items: readonly AuditChecklistItem[];
	title?: string;
}

export function ScoreChangeList({ items, title }: ScoreChangeListProps) {
	const drops = useMemo(() => getScoreDrops(items), [items]);
	return (
		<Card
			variant="outlined"
			title={title ?? text.scoreChangesTitle}
			padding="compact"
		>
			{drops.length === 0 ? (
				<p className="text-sm text-fg-secondary">
					{content.reviewSummary.noChanges}
				</p>
			) : (
				<ul className="divide-y divide-line">
					{drops.map(({ item, dealerScore, reviewerScore, drop }) => (
						<li key={item.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
							<p className="break-words text-sm font-medium text-fg">
								{item.sequence}. {item.title}
							</p>
							<p className="flex flex-wrap items-center gap-2 text-sm">
								<ArrowDown
									className="size-4 text-caution-text"
									aria-hidden="true"
								/>
								<span className="font-semibold tabular-nums text-fg">
									{format(text.scoreChangeLine, {
										dealer: dealerScore,
										reviewer: reviewerScore,
									})}
								</span>
								<span className={CAUTION_CHIP}>−{drop}</span>
							</p>
							<p className="break-words text-sm text-fg-secondary">
								<span className="font-medium text-fg-label">
									{text.reasonLabel}:{" "}
								</span>
								{item.review?.scoreChangeReason ?? text.noReason}
							</p>
						</li>
					))}
				</ul>
			)}
		</Card>
	);
}

// ── Evidence thumbnails with map links ───────────────────────────────

export function EvidenceGallery({
	evidence,
}: {
	evidence: readonly AuditItemEvidence[];
}) {
	const [preview, setPreview] = useState<AuditItemEvidence | null>(null);
	if (evidence.length === 0) {
		return (
			<p className="flex items-center gap-1.5 text-xs text-fg-secondary">
				<Camera className="size-4" aria-hidden="true" />
				{text.noEvidence}
			</p>
		);
	}
	return (
		<>
			<ul className="grid gap-3 sm:grid-cols-2">
				{evidence.map((photo) => (
					<li
						key={photo.id}
						className="space-y-2 rounded-lg border border-line bg-surface p-2"
					>
						<button
							type="button"
							onClick={() => setPreview(photo)}
							className="block w-full cursor-zoom-in overflow-hidden rounded-md"
							aria-label={`${text.openPhoto}: ${photo.fileName}`}
						>
							<img
								src={photo.thumbnailUrl ?? photo.url}
								alt={photo.fileName}
								loading="lazy"
								className="h-32 w-full object-cover"
							/>
						</button>
						<GeoLocationLink
							location={{
								latitude: photo.latitude,
								longitude: photo.longitude,
								accuracy: photo.accuracyMeters ?? undefined,
								capturedAt: photo.capturedAt,
							}}
							showTime
						/>
						<Button
							type="button"
							text="Download photo"
							Icon={Download}
							appearance="standard"
							variant="outline"
							size="sm"
							fullWidth
							onClick={() => void downloadPhoto(photo.url, photo.fileName)}
						/>
					</li>
				))}
			</ul>
			<Modal
				open={preview !== null}
				title={preview?.fileName ?? ""}
				size="xl"
				onClose={() => setPreview(null)}
			>
				{preview ? (
					<ZoomableImage src={preview.url} alt={preview.fileName} />
				) : null}
			</Modal>
		</>
	);
}

// ── Deficiencies ──────────────────────────────────────────────────────

interface DeficiencyListProps {
	items: readonly AuditChecklistItem[];
	title?: string;
	emptyText?: string;
	/** Dealers do not see the reviewer's private notes on other pages. */
	showReviewerNote: boolean;
	showEvidence: boolean;
}

export function DeficiencyList({
	items,
	title,
	emptyText,
	showReviewerNote,
	showEvidence,
}: DeficiencyListProps) {
	const deficiencies = useMemo(() => getDeficiencies(items), [items]);
	return (
		<Card
			variant="outlined"
			title={title ?? text.deficienciesTitle}
			padding="compact"
		>
			{deficiencies.length === 0 ? (
				<p className="text-sm text-fg-secondary">
					{emptyText ?? content.reports.noDeficiencies}
				</p>
			) : (
				<ul className="divide-y divide-line">
					{deficiencies.map(({ item, finalScore }) => (
						<li key={item.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
							<div className="flex flex-wrap items-start justify-between gap-2">
								<p className="min-w-0 break-words text-sm font-medium text-fg">
									{item.sequence}. {item.title}
								</p>
								<span className={CAUTION_CHIP}>
									{format(text.deficiencyScore, {
										score: finalScore,
										max: item.maxScore,
									})}
								</span>
							</div>
							<p className="text-xs text-fg-secondary">{item.sectionName}</p>
							{showReviewerNote && item.review?.remarks ? (
								<p className="break-words text-sm text-fg">
									<span className="font-medium text-fg-label">
										{text.reviewerRemark}:{" "}
									</span>
									{item.review.remarks}
								</p>
							) : null}
							{showEvidence ? (
								<EvidenceGallery evidence={item.self.evidence} />
							) : null}
						</li>
					))}
				</ul>
			)}
		</Card>
	);
}
