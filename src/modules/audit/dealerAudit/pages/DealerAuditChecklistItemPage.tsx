// modules/audit/dealerAudit/pages/DealerAuditChecklistItemPage.tsx
//
// One parameter at a time, for reviewers and viewers. The reviewer sees the
// dealer's evidence and answer beside their own score (stacked on phones).
// The audited dealer is sent to DealerAuditWorkspace (on the checklist route),
// their only screen for parameters. Modes, from the audit-scoped permissions:
//   REVIEW     reviewer scores the dealer's answer
//   READ_ONLY  everyone else, and every closed audit
//
// Nothing is sent while scoring: decisions are held and submitted together from
// the review summary. Footer: Cancel / Previous, then Next / Review & submit.

import { ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";

import { Badge } from "../../../../components/common/Badge";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { Modal } from "../../../../components/common/Modal";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { dealerAuditContent as content } from "../content/dealer-audit.content.ts";
import {
	getAssessmentMode,
	type DealerAuditPermissions,
} from "../utils/dealer-audit.permissions.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import type {
	DealerAudit,
	DealerAuditChecklistItem,
} from "../types/dealer-audit.types.ts";
import {
	flattenChecklistItems,
	getChecklistProgress,
	getItemNeighbours,
	getReviewProgress,
	getScoreOptions,
	type ChecklistProgress,
} from "../../shared/execution/audit-execution.utils.ts";
import {
	PageError,
	PageLoading,
	PageNoAccess,
} from "../components/AuditPageStates";
import type { ItemNavigationTarget } from "../../shared/execution/components/ChecklistItemShell";
import SelfAssessmentAnswerPanel from "../../shared/execution/components/SelfAssessmentAnswerPanel";
import ReviewItemForm from "../../shared/execution/components/ReviewItemForm";
import ReviewResultPanel from "../../shared/execution/components/ReviewResultPanel";
import { useAuditPermissions } from "../hooks/useDealerAuditAccess";
import {
	useDealerAudit,
	useDealerAuditChecklist,
} from "../hooks/useDealerAudits";
import { reviewDrafts, useReviewItemDraft } from "../hooks/useReviewItemDraft";
import { useClarificationDraft } from "../hooks/useChecklistItemDraft";
import {
	DiscardChangesDialog,
	ItemStepFooter,
} from "../components/AuditWorkflowActions";
import { useAuditReminders } from "../hooks/useDealerAudits";
import { EvidenceGallery } from "../components/AuditReviewSections";
import {
	dealerCycleContent,
	formatCycleMessage,
} from "../content/dealer-cycle.content.ts";
import AuditReminderBanner from "../../shared/execution/components/AuditReminderBanner";
import { ScoreChip } from "../../shared/execution/components/ChecklistItemList";
import { useSwipeNavigation } from "../../shared/execution/hooks/useSwipeNavigation";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import ItemClarificationPanel from "../../shared/execution/components/ItemClarificationPanel";

const text = content.ui.itemPage;
const reviewText = dealerCycleContent.reviewScreens;

// ── Shared workspace plumbing ─────────────────────────────────────────

interface WorkspaceProps {
	audit: DealerAudit;
	item: DealerAuditChecklistItem;
	index: number;
	total: number;
	previousId: string | null;
	nextId: string | null;
	progress: ChecklistProgress;
	permissions: DealerAuditPermissions;
}

function useItemNavigation(
	auditId: string,
	previousId: string | null,
	nextId: string | null,
	/** Where "back to list" leads; defaults to the checklist page. */
	listPath?: string,
) {
	const navigate = useNavigate();

	/** Where a target leads; null = nowhere (no neighbour). */
	const getPath = useCallback(
		(target: ItemNavigationTarget): string | null => {
			if (target === "list")
				return listPath ?? DEALER_AUDIT_ROUTES.execution.checklist(auditId);
			const id = target === "next" ? nextId : previousId;
			return id ? DEALER_AUDIT_ROUTES.execution.item(auditId, id) : null;
		},
		[auditId, listPath, nextId, previousId],
	);

	const goTo = useCallback(
		(target: ItemNavigationTarget) => {
			const path = getPath(target);
			if (path) navigate(path);
		},
		[getPath, navigate],
	);

	return { goTo };
}

// ── Clarification (connects the shared panel to the draft) ────────────

interface DealerClarificationPanelProps {
	auditId: string;
	item: DealerAuditChecklistItem;
	/** permissions.canRespondToClarification */
	canRespond: boolean;
}

export function DealerClarificationPanel({
	auditId,
	item,
	canRespond,
}: DealerClarificationPanelProps) {
	const draft = useClarificationDraft(auditId, item.id);

	return (
		<ItemClarificationPanel
			item={item}
			canRespond={canRespond}
			isSubmitting={false}
			errorMessage={null}
			onResetError={() => undefined}
			onRespond={async () => undefined}
			draft={draft}
		/>
	);
}

// ── Reviewer ──────────────────────────────────────────────────────────

/** What each score means, marked with the dealer's and the reviewer's pick. */
function ScoringGuide({
	item,
	reviewerScore,
}: {
	item: DealerAuditChecklistItem;
	reviewerScore: number | null;
}) {
	return (
		<ul className="space-y-2">
			{getScoreOptions(item).map((option) => (
				<li
					key={option.score}
					className={`audit-review-level ${option.score === reviewerScore ? "is-selected" : ""}`}
				>
					<ScoreChip
						score={option.score}
						min={item.minScore}
						max={item.maxScore}
					/>
					<span className="min-w-0 flex-1 break-words text-sm text-fg">
						{option.criteria}
					</span>
					{option.score === reviewerScore ? (
						<Badge size="sm" variant="brand">
							{reviewText.you}
						</Badge>
					) : null}
					{option.score === item.self.score ? (
						<Badge size="sm" variant="neutral">
							{reviewText.dealer}
						</Badge>
					) : null}
				</li>
			))}
		</ul>
	);
}

function ReviewWorkspace({
	audit,
	item,
	index,
	total,
	previousId,
	nextId,
	permissions,
}: WorkspaceProps) {
	const navigate = useNavigate();
	const { goTo } = useItemNavigation(audit.id, previousId, nextId);
	const draft = useReviewItemDraft({ auditId: audit.id, item });
	const [showExpected, setShowExpected] = useState(false);
	const reminders = useAuditReminders(audit, "INTERNAL").filter((reminder) =>
		reminder.id.startsWith("period-"),
	);

	const [isDiscardOpen, setIsDiscardOpen] = useState(false);

	const swipe = useSwipeNavigation({
		disabled: false,
		onNext: () => {
			if (nextId) goTo("next");
		},
		onPrevious: () => {
			if (previousId) goTo("previous");
		},
	});

	// Next and Review check the changes made here; the arrows just move.
	const proceed = (): void => {
		if (!draft.validate()) return;
		if (nextId) goTo("next");
		else void navigate(DEALER_AUDIT_ROUTES.audits.reviewSummary(audit.id));
	};

	const handleCancel = (): void => {
		if (reviewDrafts.has(audit.id)) setIsDiscardOpen(true);
		else goTo("list");
	};

	const footer = (
		<ItemStepFooter
			onPrevious={previousId ? () => goTo("previous") : null}
			onNext={nextId ? proceed : null}
			onCancel={handleCancel}
			onReview={proceed}
			hint={draft.isDirty ? dealerCycleContent.stepper.unsent : null}
		/>
	);

	const arrow = (
		target: "previous" | "next",
		id: string | null,
		label: string,
	) => (
		<Button
			type="button"
			appearance="icon"
			variant="secondary"
			Icon={target === "previous" ? ChevronLeft : ChevronRight}
			aria-label={label}
			disabled={!id}
			onClick={() => goTo(target)}
		/>
	);

	return (
		<PageSectionLayout className="audit-page">
			<header className="flex items-center gap-2">
				<PageNavigation
					variant="button"
					direction="back"
					ariaLabel={text.backToList}
					to={DEALER_AUDIT_ROUTES.execution.checklist(audit.id)}
				/>
				<div className="min-w-0 flex-1">
					<h1 className="text-lg font-semibold text-fg">
						{formatCycleMessage(reviewText.itemOf, {
							index: index + 1,
							total,
						})}
					</h1>
					<p className="truncate text-sm text-fg-secondary">
						{item.title} · {item.sectionName}
					</p>
				</div>
				{arrow("previous", previousId, reviewText.previous)}
				{arrow("next", nextId, reviewText.next)}
			</header>

			<div className="audit-stack audit-stack-pad-footer sm:pb-0" {...swipe}>
				<AuditReminderBanner reminders={reminders} />

				{item.clarification && permissions.canViewComments ? (
					<DealerClarificationPanel
						auditId={audit.id}
						item={item}
						canRespond={false}
					/>
				) : null}

				<div className="audit-review-columns">
					<div className="audit-review-column">
						{item.criteria.length > 0 || item.guidance ? (
							<Card
								variant="outlined"
								accordion
								titleAs="h2"
								title={reviewText.criteria}
							>
								{item.guidance ? (
									<p className="mb-2 whitespace-pre-wrap break-words text-sm text-fg-secondary">
										{item.guidance}
									</p>
								) : null}
								<ul className="list-disc space-y-1 pl-5 text-sm text-fg">
									{item.criteria.map((criterion) => (
										<li key={criterion} className="break-words">
											{criterion}
										</li>
									))}
								</ul>
							</Card>
						) : null}

						<Card
							variant="outlined"
							accordion
							titleAs="h2"
							title={reviewText.evidence}
						>
							<div className="space-y-3">
								{item.referencePhotoUrl ? (
									<Button
										type="button"
										text={reviewText.expected}
										Icon={ImageIcon}
										appearance="standard"
										variant="outline"
										size="sm"
										onClick={() => setShowExpected(true)}
									/>
								) : null}
								<EvidenceGallery evidence={item.self.evidence} />
							</div>
						</Card>

						<Card
							variant="outlined"
							titleAs="h2"
							title={reviewText.selfAssessment}
							actions={
								<Badge size="sm" variant="neutral">
									{reviewText.locked}
								</Badge>
							}
						>
							<div className="space-y-2 text-sm">
								{item.isScored ? (
									<p className="flex flex-wrap items-center gap-2 text-fg">
										<span className="font-semibold">{reviewText.score}</span>
										{item.self.score === null ? (
											reviewText.noScore
										) : (
											<ScoreChip
												score={item.self.score}
												min={item.minScore}
												max={item.maxScore}
											/>
										)}
										{getScoreOptions(item).find(
											(option) => option.score === item.self.score,
										)?.criteria ?? null}
									</p>
								) : null}
								<p className="whitespace-pre-wrap break-words text-fg-secondary">
									<span className="font-semibold text-fg">
										{reviewText.remarks}:{" "}
									</span>
									{item.self.remarks || reviewText.noRemarks}
								</p>
							</div>
						</Card>
					</div>

					<div className="audit-review-column">
						{item.isScored ? (
							<>
								<Card
									variant="outlined"
									titleAs="h2"
									title={`${reviewText.yourScore} *`}
								>
									<ReviewItemForm
										item={item}
										draft={draft}
										editable
										part="score"
									/>
								</Card>
								<Card
									variant="outlined"
									accordion
									titleAs="h2"
									title={reviewText.guide}
								>
									<ScoringGuide
										item={item}
										reviewerScore={draft.values.score}
									/>
								</Card>
							</>
						) : null}
						<Card variant="outlined" titleAs="h2" title={reviewText.decision}>
							<ReviewItemForm
								item={item}
								draft={draft}
								editable
								part="decision"
							/>
						</Card>
					</div>
				</div>

				<div className="audit-inline-footer hidden sm:flex">{footer}</div>
			</div>

			<div className="audit-sticky-footer sm:hidden">
				<div className="audit-sticky-footer-inner">{footer}</div>
			</div>

			<DiscardChangesDialog
				open={isDiscardOpen}
				onClose={() => setIsDiscardOpen(false)}
				onDiscard={() => {
					reviewDrafts.clear(audit.id);
					goTo("list");
				}}
			/>

			<Modal
				open={showExpected}
				title={reviewText.expectedTitle}
				size="lg"
				onClose={() => setShowExpected(false)}
			>
				{item.referencePhotoUrl ? (
					<img
						src={item.referencePhotoUrl}
						alt={reviewText.expectedTitle}
						className="w-full rounded-md"
					/>
				) : null}
			</Modal>
		</PageSectionLayout>
	);
}

// ── Read-only ─────────────────────────────────────────────────────────

function ReadOnlyWorkspace({
	audit,
	item,
	index,
	total,
	previousId,
	nextId,
	permissions,
}: WorkspaceProps) {
	// Admins open parameters from the audit view, so "back" returns there.
	const listPath = permissions.canCreateAudit
		? DEALER_AUDIT_ROUTES.audits.detail(audit.id)
		: DEALER_AUDIT_ROUTES.execution.checklist(audit.id);
	const { goTo } = useItemNavigation(audit.id, previousId, nextId, listPath);
	const [showExpected, setShowExpected] = useState(false);

	const swipe = useSwipeNavigation({
		disabled: false,
		onNext: () => {
			if (nextId) goTo("next");
		},
		onPrevious: () => {
			if (previousId) goTo("previous");
		},
	});

	const arrow = (
		target: "previous" | "next",
		id: string | null,
		label: string,
	) => (
		<Button
			type="button"
			appearance="icon"
			variant="secondary"
			Icon={target === "previous" ? ChevronLeft : ChevronRight}
			aria-label={label}
			disabled={!id}
			onClick={() => goTo(target)}
		/>
	);

	const footer = (
		<div className="audit-step-footer">
			<Button
				type="button"
				text={reviewText.previous}
				Icon={ChevronLeft}
				appearance="standard"
				variant="outline"
				size="lg"
				disabled={!previousId}
				onClick={() => goTo("previous")}
			/>
			<Button
				type="button"
				text={reviewText.next}
				Icon={ChevronRight}
				iconPosition="right"
				appearance="standard"
				variant="brand"
				size="lg"
				disabled={!nextId}
				onClick={() => goTo("next")}
			/>
		</div>
	);

	return (
		<PageSectionLayout className="audit-page">
			<header className="flex items-center gap-2">
				<PageNavigation
					variant="button"
					direction="back"
					ariaLabel={text.backToList}
					to={listPath}
				/>
				<div className="min-w-0 flex-1">
					<h1 className="text-lg font-semibold text-fg">
						{formatCycleMessage(reviewText.itemOf, {
							index: index + 1,
							total,
						})}
					</h1>
					<p className="truncate text-sm text-fg-secondary">
						{item.title} · {item.sectionName}
					</p>
				</div>
				{arrow("previous", previousId, reviewText.previous)}
				{arrow("next", nextId, reviewText.next)}
			</header>

			<div className="audit-stack audit-stack-pad-footer sm:pb-0" {...swipe}>
				{item.clarification && permissions.canViewComments ? (
					<DealerClarificationPanel
						auditId={audit.id}
						item={item}
						canRespond={false}
					/>
				) : null}

				<div className="audit-review-columns">
					<div className="audit-review-column">
						{item.criteria.length > 0 || item.guidance ? (
							<Card
								variant="outlined"
								accordion
								titleAs="h2"
								title={reviewText.criteria}
							>
								{item.guidance ? (
									<p className="mb-2 whitespace-pre-wrap break-words text-sm text-fg-secondary">
										{item.guidance}
									</p>
								) : null}
								<ul className="list-disc space-y-1 pl-5 text-sm text-fg">
									{item.criteria.map((criterion) => (
										<li key={criterion} className="break-words">
											{criterion}
										</li>
									))}
								</ul>
							</Card>
						) : null}

						<Card variant="outlined" titleAs="h2" title={reviewText.evidence}>
							<div className="space-y-3">
								{item.referencePhotoUrl ? (
									<Button
										type="button"
										text={reviewText.expected}
										Icon={ImageIcon}
										appearance="standard"
										variant="outline"
										size="sm"
										onClick={() => setShowExpected(true)}
									/>
								) : null}
								<EvidenceGallery evidence={item.self.evidence} />
							</div>
						</Card>
					</div>

					<div className="audit-review-column">
						<Card variant="outlined" titleAs="h2" title={text.dealerAnswer}>
							<SelfAssessmentAnswerPanel item={item} />
						</Card>
						{permissions.canViewReviewerAssessment ? (
							<Card variant="outlined" titleAs="h2" title={text.reviewerResult}>
								<ReviewResultPanel item={item} />
							</Card>
						) : null}
					</div>
				</div>

				<div className="audit-inline-footer hidden sm:flex">{footer}</div>
			</div>

			<div className="audit-sticky-footer sm:hidden">
				<div className="audit-sticky-footer-inner">{footer}</div>
			</div>

			<Modal
				open={showExpected}
				title={reviewText.expectedTitle}
				size="lg"
				onClose={() => setShowExpected(false)}
			>
				{item.referencePhotoUrl ? (
					<img
						src={item.referencePhotoUrl}
						alt={reviewText.expectedTitle}
						className="w-full rounded-md"
					/>
				) : null}
			</Modal>
		</PageSectionLayout>
	);
}

// ── Page ──────────────────────────────────────────────────────────────

export default function DealerAuditChecklistItemPage() {
	const { auditId, itemId } = useParams();
	const navigate = useNavigate();

	const auditQuery = useDealerAudit(auditId);
	const checklistQuery = useDealerAuditChecklist(auditId);
	const audit = auditQuery.data;
	const permissions = useAuditPermissions(audit);
	const mode = getAssessmentMode(permissions);

	const items = useMemo(
		() =>
			checklistQuery.data
				? flattenChecklistItems(checklistQuery.data.sections)
				: [],
		[checklistQuery.data],
	);
	const neighbours = useMemo(
		() => getItemNeighbours(items, itemId ?? ""),
		[items, itemId],
	);
	const item = neighbours.index >= 0 ? items[neighbours.index] : undefined;

	const progress = useMemo(
		() =>
			mode === "REVIEW"
				? getReviewProgress(items)
				: getChecklistProgress(items),
		[items, mode],
	);

	const listPath = auditId
		? DEALER_AUDIT_ROUTES.execution.checklist(auditId)
		: "";

	if (auditQuery.isLoading || checklistQuery.isLoading) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				<PageLoading label={text.loading} />
			</PageSectionLayout>
		);
	}

	if (auditQuery.isError || checklistQuery.isError || !audit) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				<PageError
					title={text.errorTitle}
					retryLabel={text.retry}
					message={getAuditActionErrorMessage(
						auditQuery.error ?? checklistQuery.error,
						"parameter",
					)}
					onRetry={() => {
						void auditQuery.refetch();
						void checklistQuery.refetch();
					}}
				/>
			</PageSectionLayout>
		);
	}

	if (!permissions.canView) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				<PageNoAccess
					variant="warning"
					title={text.deniedTitle}
					description={text.deniedDescription}
				/>
			</PageSectionLayout>
		);
	}

	if (permissions.canViewMyAudits) {
		return (
			<Navigate
				to={`${listPath}?item=${encodeURIComponent(itemId ?? "")}`}
				replace
			/>
		);
	}

	if (!item) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				<Card title={text.notFoundTitle}>
					<p className="mb-3 text-sm text-fg-secondary">
						{text.notFoundDescription}
					</p>
					<Button
						type="button"
						text={text.backToList}
						variant="brand"
						onClick={() => navigate(listPath)}
					/>
				</Card>
			</PageSectionLayout>
		);
	}

	const common: WorkspaceProps = {
		audit,
		item,
		index: neighbours.index,
		total: neighbours.total,
		previousId: neighbours.previous?.id ?? null,
		nextId: neighbours.next?.id ?? null,
		progress,
		permissions,
	};

	// `key` gives every parameter its own draft state.
	if (mode === "REVIEW") {
		// Scoring needs a started review; the list has the "Start review" button.
		if (audit.status !== "UNDER_REVIEW") {
			return <Navigate to={listPath} replace />;
		}
		return <ReviewWorkspace key={item.id} {...common} />;
	}
	return <ReadOnlyWorkspace key={item.id} {...common} />;
}
