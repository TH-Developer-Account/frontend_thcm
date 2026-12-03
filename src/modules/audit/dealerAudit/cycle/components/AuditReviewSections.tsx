// modules/audit/dealerAudit/cycle/components/AuditReviewSections.tsx
//
// Read-only building blocks shared by the status, review-summary, approval
// and report pages, so every screen shows scores, score changes and
// deficiencies the same way.

import { ArrowDown, Camera, Download } from "lucide-react";
import { useMemo, useState } from "react";

import Button from "../../../../../components/common/Button";
import Card from "../../../../../components/common/Card";
import { Modal } from "../../../../../components/common/Modal";
import {
	downloadPhoto,
	ZoomableImage,
} from "../../../shared/components/EvidenceCaptureField";
import GeoLocationLink from "../../../shared/components/GeoLocationLink";
import ScoreMatrix, {
	type ScoreMatrixLabels,
} from "../../../shared/components/ScoreMatrix";
import type {
	AuditChecklistItem,
	AuditChecklistSection,
	AuditItemEvidence,
} from "../../../shared/execution/audit-execution.types";
import {
	dealerCycleContent as content,
	formatCycleMessage as format,
} from "../dealer-cycle.content";
import {
	buildScoreMatrixRows,
	getDeficiencies,
	getScoreDrops,
} from "../dealer-cycle.logic";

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
	return (
		<Card variant="outlined" title={title} padding="compact">
			<ScoreMatrix
				rows={rows}
				labels={matrixLabels}
				showReviewer={showReviewer}
				showFinal={showFinal}
				showTotal
			/>
		</Card>
	);
}

// ── Score ring ────────────────────────────────────────────────────────

export function ScoreRing({ score, max }: { score: number; max: number }) {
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
				<span className="text-xs tabular-nums text-fg-secondary">of {max}</span>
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
