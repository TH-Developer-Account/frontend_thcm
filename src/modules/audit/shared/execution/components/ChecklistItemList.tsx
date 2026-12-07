// modules/audit/shared/execution/components/ChecklistItemList.tsx
//
// Section-grouped parameter list. Presentational: routing is injected via
// getItemHref so this component knows nothing about the router.

import {
	Check,
	ChevronRight,
	CircleCheck,
	CircleDashed,
	MessageSquareWarning,
} from "lucide-react";
import type { ComponentType, ReactNode } from "react";

import { Badge } from "../../../../../components/common/Badge";
import Card from "../../../../../components/common/Card";
import {
	auditExecutionContent as content,
	formatAuditMessage as format,
} from "../audit-execution.content.ts";
import type {
	AuditChecklistItem,
	AuditChecklistSection,
} from "../audit-execution.types.ts";
import {
	formatScore,
	getItemWorkState,
	getSectionProgress,
	hasScoreChanged,
	isItemReviewed,
	type ItemWorkState,
} from "../audit-execution.utils.ts";

const text = content.itemList;

const STATE_ICON: Record<
	ItemWorkState,
	ComponentType<{ className?: string }>
> = {
	CLARIFICATION_OPEN: MessageSquareWarning,
	CLARIFICATION_RESPONDED: CircleCheck,
	COMPLETE: CircleCheck,
	PENDING: CircleDashed,
};

const STATE_CLASS: Record<ItemWorkState, string> = {
	CLARIFICATION_OPEN: "text-caution-text",
	CLARIFICATION_RESPONDED: "text-notice-text",
	COMPLETE: "text-positive-text",
	PENDING: "text-fg-muted",
};

/** A score coloured by where it falls on the parameter's own scale. */
export function ScoreChip({
	score,
	min,
	max,
}: {
	score: number | null;
	min: number;
	max: number;
}) {
	const ratio =
		score === null ? null : max === min ? 1 : (score - min) / (max - min);
	const tone =
		ratio === null
			? "border-line bg-surface-muted text-fg-secondary"
			: ratio < 0.4
				? "border-danger-line bg-danger-bg text-danger-text"
				: ratio < 0.75
					? "border-caution-line bg-caution-bg text-caution-text"
					: "border-positive-line bg-positive-bg text-positive-text";
	return (
		<span
			className={`inline-flex min-w-7 justify-center rounded-md border px-1.5 py-0.5 text-xs font-semibold tabular-nums ${tone}`}
		>
			{score ?? "—"}
		</span>
	);
}

export function ReviewDecisionBadge({ item }: { item: AuditChecklistItem }) {
	const decision = item.review?.decision ?? "PENDING";
	return (
		<Badge
			size="sm"
			variant={
				decision === "ACCEPTED"
					? "success"
					: decision === "CLARIFICATION_REQUIRED"
						? "warning"
						: "neutral"
			}
		>
			{decision === "PENDING"
				? text.decisionPending
				: content.review.decisions[decision]}
		</Badge>
	);
}

interface ReviewRowProps {
	item: AuditChecklistItem;
	showReviewer: boolean;
	scoreLabel: string;
}

function ReviewRow({ item, showReviewer, scoreLabel }: ReviewRowProps) {
	const reviewed = showReviewer && isItemReviewed(item);
	const reviewerScore = reviewed ? (item.review?.score ?? null) : null;
	return (
		<>
			<span className="dealer-ws-number">{item.sequence}</span>
			<span className="min-w-0 flex-1 space-y-1">
				<span className="block break-words text-sm font-semibold text-fg">
					{item.title}
				</span>
				<span className="flex flex-wrap items-center gap-1.5 text-xs text-fg-secondary">
					{item.isScored ? (
						<>
							<span>{reviewed ? scoreLabel : text.dealerScored}</span>
							<ScoreChip
								score={item.self.score}
								min={item.minScore}
								max={item.maxScore}
							/>
							{reviewed ? (
								<>
									<span aria-hidden="true">→</span>
									<ScoreChip
										score={reviewerScore}
										min={item.minScore}
										max={item.maxScore}
									/>
									{hasScoreChanged(item.self.score, reviewerScore) ? (
										<span>· {text.scoreChanged}</span>
									) : null}
								</>
							) : null}
						</>
					) : null}
					{showReviewer ? <ReviewDecisionBadge item={item} /> : null}
				</span>
			</span>
			{reviewed ? (
				<span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-positive text-white">
					<Check className="size-4" aria-hidden="true" />
					<span className="sr-only">{text.reviewed}</span>
				</span>
			) : (
				<CircleDashed
					className="size-6 shrink-0 text-fg-muted"
					aria-label={text.notReviewed}
				/>
			)}
			<ChevronRight
				className="size-4 shrink-0 text-fg-muted"
				aria-hidden="true"
			/>
		</>
	);
}

interface ChecklistItemListProps {
	sections: readonly AuditChecklistSection[];
	/** Show the reviewer's score/decision beside the self-assessed one. */
	showReviewer: boolean;
	highlightedItemIds?: ReadonlySet<string>;
	/** "review": collapsible section cards with dealer → reviewer scores. */
	variant?: "default" | "review";
	/** Review layout: whose score follows the dealer's. */
	isOwnReview?: boolean;
	/** Review layout: sections open on first render. Default: all. */
	openSectionIds?: ReadonlySet<string>;
	/** Renders a router link; keeps this component router-agnostic. */
	renderLink: (
		item: AuditChecklistItem,
		className: string,
		children: ReactNode,
	) => ReactNode;
}

export default function ChecklistItemList({
	sections,
	showReviewer,
	highlightedItemIds,
	variant = "default",
	isOwnReview = true,
	openSectionIds,
	renderLink,
}: ChecklistItemListProps) {
	if (variant === "review") {
		return (
			<div className="space-y-3">
				{sections.map((section) => (
					<Card
						key={section.id}
						variant="outlined"
						padding="none"
						accordion
						defaultExpanded={openSectionIds?.has(section.id) ?? true}
						titleAs="h3"
						title={section.name}
						actions={
							<span className="text-xs text-fg-secondary">
								{format(text.sectionCount, { count: section.items.length })}
							</span>
						}
					>
						<ul>
							{section.items.map((item) => (
								<li key={item.id}>
									{renderLink(
										item,
										"dealer-ws-row",
										<ReviewRow
											item={item}
											showReviewer={showReviewer}
											scoreLabel={
												isOwnReview ? text.dealerToYou : text.dealerToReviewer
											}
										/>,
									)}
								</li>
							))}
						</ul>
					</Card>
				))}
			</div>
		);
	}

	return (
		<div className="space-y-3">
			{sections.map((section) => {
				const progress = getSectionProgress(section);
				return (
					<section
						key={section.id}
						aria-labelledby={`section-${section.id}`}
						className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm"
					>
						<header className="flex items-center justify-between gap-2 border-b border-line bg-surface-muted px-3 py-3">
							<h3
								id={`section-${section.id}`}
								className="text-sm font-semibold text-fg"
							>
								{section.name}
							</h3>
							<span className="shrink-0 text-xs font-medium tabular-nums text-fg-secondary">
								{progress.completed}/{progress.total}
							</span>
						</header>
						<ul className="divide-y divide-line">
							{section.items.map((item) => {
								const state = getItemWorkState(item);
								const StateIcon = STATE_ICON[state];
								const isHighlighted = highlightedItemIds?.has(item.id) ?? false;
								return (
									<li key={item.id}>
										{renderLink(
											item,
											`flex min-h-14 items-center gap-3 px-3 py-2 hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus ${
												isHighlighted ? "bg-danger-bg" : ""
											}`,
											<>
												{state === "COMPLETE" ? (
													<span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-positive text-white">
														<Check className="size-4" aria-hidden="true" />
													</span>
												) : (
													<StateIcon
														className={`size-6 shrink-0 ${STATE_CLASS[state]}`}
													/>
												)}
												<span className="min-w-0 flex-1">
													<span className="block break-words text-sm font-medium text-fg">
														{item.sequence}. {item.title}
													</span>
													<span className="block text-xs text-fg-secondary">
														{text.states[state]}
														{showReviewer &&
														item.review &&
														item.review.decision !== "PENDING"
															? ` · ${content.review.decisions[item.review.decision]}`
															: ""}
													</span>
												</span>
												{item.isScored ? (
													<span className="shrink-0 text-right text-xs tabular-nums">
														<span className="block text-sm font-semibold text-fg">
															{formatScore(item.self.score, item.maxScore)}
														</span>
														{showReviewer &&
														item.review?.score !== undefined &&
														item.review?.score !== null ? (
															<span className="block text-fg-secondary">
																{text.reviewerScorePrefix}{" "}
																{formatScore(item.review.score, item.maxScore)}
															</span>
														) : null}
													</span>
												) : null}
											</>,
										)}
									</li>
								);
							})}
						</ul>
					</section>
				);
			})}
		</div>
	);
}
