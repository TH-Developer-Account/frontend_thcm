// modules/audit/dealerAudit/pages/DealerAuditChecklistPage.tsx
//
// The parameters of one audit, grouped by section. The dealer gets
// DealerAuditWorkspace (answer on the same screen on web, a collapsible list
// on phones). The reviewer gets progress, filters and section cards with
// dealer → own scores; read-only viewers get the plain list.

import { ListChecks, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { SearchInput } from "../../../../components/forms/SearchInput";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { dealerAuditContent as content } from "../content/dealer-audit.content.ts";
import { getAssessmentMode } from "../utils/dealer-audit.permissions.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import type { DealerAuditSection } from "../types/dealer-audit.types.ts";
import {
	flattenChecklistItems,
	getChecklistProgress,
	getReviewProgress,
	isItemReviewed,
	isChecklistItemComplete,
	isItemClarificationOpen,
} from "../../shared/execution/audit-execution.utils.ts";
import {
	PageError,
	PageLoading,
	PageNoAccess,
} from "../components/AuditPageStates";
import AuditProgressSummary from "../../shared/execution/components/AuditProgressSummary";
import AuditReminderBanner from "../../shared/execution/components/AuditReminderBanner";
import AuditStatusBadge from "../components/AuditStatusBadge";
import AuditWorkflowActions from "../components/AuditWorkflowActions";
import DealerAuditWorkspace from "../components/DealerAuditWorkspace";
import ChecklistItemList from "../../shared/execution/components/ChecklistItemList";
import { useAuditReminders } from "../hooks/useDealerAudits";
import {
	useAuditPermissions,
	useDealerAuditSession,
} from "../hooks/useDealerAuditAccess";
import {
	useDealerAudit,
	useDealerAuditChecklist,
} from "../hooks/useDealerAudits";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import {
	dealerCycleContent,
	formatCycleMessage,
} from "../content/dealer-cycle.content.ts";
import { useStartReview } from "../hooks/useDealerAuditMutations";
import { useReviewDraftSections } from "../hooks/useReviewItemDraft";

const text = content.ui.checklist;
const reviewText = dealerCycleContent.reviewScreens;

type ChecklistFilter = "ALL" | "TODO" | "DONE";

export default function DealerAuditChecklistPage() {
	const { auditId } = useParams();
	const navigate = useNavigate();
	const { role } = useDealerAuditSession();
	const [filter, setFilter] = useState<ChecklistFilter>("ALL");
	const [search, setSearch] = useState("");

	const startReview = useStartReview();

	const auditQuery = useDealerAudit(auditId);
	const checklistQuery = useDealerAuditChecklist(auditId);
	const audit = auditQuery.data;
	const permissions = useAuditPermissions(audit);
	const mode = getAssessmentMode(permissions);

	// The reviewer opens the parameters directly, so the review starts here:
	// once, with no extra click. A failure shows a retry button below.
	const autoStarted = useRef(false);
	const canAutoStart =
		!!audit &&
		permissions.canReview &&
		(audit.status === "SUBMITTED" || audit.status === "RESUBMITTED");
	useEffect(() => {
		if (canAutoStart && audit && !autoStarted.current) {
			autoStarted.current = true;
			startReview.mutate(audit.id);
		}
	}, [canAutoStart, audit, startReview]);
	const reminders = useAuditReminders(
		audit,
		role === "DEALER" ? "DEALER" : "INTERNAL",
	);

	const serverSections = useMemo(
		() => checklistQuery.data?.sections ?? [],
		[checklistQuery.data],
	);
	// Includes the reviewer's unsent scores (none for anyone else).
	const sections = useReviewDraftSections(auditId ?? "", serverSections);
	const items = useMemo(() => flattenChecklistItems(sections), [sections]);
	const isReviewing = mode === "REVIEW";

	const progress = useMemo(
		() =>
			isReviewing ? getReviewProgress(items) : getChecklistProgress(items),
		[isReviewing, items],
	);

	const isDone = useMemo(
		() =>
			isReviewing
				? isItemReviewed
				: (item: (typeof items)[number]) =>
						isChecklistItemComplete(item) && !isItemClarificationOpen(item),
		[isReviewing],
	);

	const tabs = useMemo(
		() => [
			{ value: "ALL" as const, label: text.filters.all, count: items.length },
			{
				value: "TODO" as const,
				label: isReviewing ? text.filters.toReview : text.filters.pending,
				count: items.filter((item) => !isDone(item)).length,
			},
			{
				value: "DONE" as const,
				label: isReviewing ? text.filters.reviewed : text.filters.completed,
				count: items.filter(isDone).length,
			},
		],
		[isDone, isReviewing, items],
	);

	const visibleSections = useMemo<DealerAuditSection[]>(() => {
		const query = search.trim().toLowerCase();
		return sections
			.map((section) => ({
				...section,
				items: section.items.filter(
					(item) =>
						(filter === "ALL" || (filter === "DONE") === isDone(item)) &&
						(!query ||
							`${item.sequence}. ${item.title} ${section.name}`
								.toLowerCase()
								.includes(query)),
				),
			}))
			.filter((section) => section.items.length > 0);
	}, [filter, isDone, search, sections]);

	const detailPath = auditId ? DEALER_AUDIT_ROUTES.audits.detail(auditId) : "";

	if (auditQuery.isLoading || checklistQuery.isLoading) {
		return (
			<PageSectionLayout className="audit-page">
				<PageLoading label={text.loading} />
			</PageSectionLayout>
		);
	}

	if (auditQuery.isError || checklistQuery.isError || !audit) {
		return (
			<PageSectionLayout className="audit-page">
				<PageError
					title={text.errorTitle}
					retryLabel={text.retry}
					message={getAuditActionErrorMessage(
						auditQuery.error ?? checklistQuery.error,
						"checklist",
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
			<PageSectionLayout className="audit-page">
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
			<PageSectionLayout className="audit-page">
				<DealerAuditWorkspace
					key={audit.id}
					audit={audit}
					permissions={permissions}
					sections={serverSections}
					reminders={reminders}
				/>
			</PageSectionLayout>
		);
	}

	if (isReviewing) {
		const pending = items.filter((item) => !isDone(item)).length;
		const hasStarted = audit.status === "UNDER_REVIEW";
		const query = search.trim();
		// Open where the work is; searching or filtering opens every match.
		const firstPending = sections.find((section) =>
			section.items.some((item) => !isDone(item)),
		);
		const openSectionIds =
			query || filter !== "ALL" || !firstPending
				? undefined
				: new Set([firstPending.id]);
		const summaryButton = (fullWidth: boolean) => (
			<Button
				type="button"
				text={reviewText.summary}
				Icon={ListChecks}
				appearance="standard"
				variant="brand"
				size={fullWidth ? "lg" : "md"}
				fullWidth={fullWidth}
				disabled={!permissions.canReview || pending > 0}
				onClick={() =>
					navigate(DEALER_AUDIT_ROUTES.audits.reviewSummary(audit.id))
				}
			/>
		);
		const leftHint =
			hasStarted && pending > 0 ? (
				<p className="text-xs text-fg-secondary" role="status">
					{formatCycleMessage(reviewText.left, { count: pending })}
				</p>
			) : pending === 0 && audit.openClarificationCount > 0 ? (
				<p className="text-xs text-fg-secondary" role="status">
					{dealerCycleContent.reviewSummary.openClarifications}
				</p>
			) : null;

		return (
			<PageSectionLayout className="audit-page">
				<PageNavigation
					variant="breadcrumbs"
					ariaLabel={reviewText.back}
					breadcrumbs={[
						{ label: "Home Screen", href: "/" },
						{ label: "Review queue", href: DEALER_AUDIT_ROUTES.reviewQueue },
						{ label: reviewText.itemsTitle },
					]}
					separator="›"
				/>
				<PageHeader
					headerText={reviewText.itemsTitle}
					subtitleText={`${[audit.dealerName, audit.location].filter(Boolean).join(", ")} · ${formatPeriodLabel(audit.period)}`}
					headerChildren={
						<div className="hidden items-center gap-3 sm:flex">
							{leftHint}
							{summaryButton(false)}
						</div>
					}
				/>

				<div className="audit-stack audit-stack-pad-footer sm:pb-0">
					<AuditReminderBanner reminders={reminders} />

					{!hasStarted && startReview.error ? (
						<div className="space-y-2">
							<Alert
								type="banner"
								variant="info"
								title={reviewText.startTitle}
							/>
							{startReview.error ? (
								<p className="form-error-text" role="alert">
									{getAuditActionErrorMessage(startReview.error, "audit")}
								</p>
							) : null}
							<Button
								type="button"
								text={reviewText.start}
								appearance="standard"
								variant="brand"
								loading={startReview.isPending}
								disabled={startReview.isPending}
								onClick={() => startReview.mutate(audit.id)}
							/>
						</div>
					) : null}

					<Card variant="outlined" padding="compact">
						<AuditProgressSummary
							label={reviewText.progress}
							progress={progress}
						/>
					</Card>

					<div className="audit-review-toolbar">
						<FilterTabs
							items={[
								{ value: "ALL", label: reviewText.all, count: items.length },
								{ value: "TODO", label: reviewText.pending, count: pending },
								{
									value: "DONE",
									label: reviewText.reviewed,
									count: items.length - pending,
								},
							]}
							value={filter}
							onChange={(value) => setFilter(value as ChecklistFilter)}
							ariaLabel={reviewText.filterLabel}
							variant="soft"
						/>
						<SearchInput
							value={search}
							onChange={setSearch}
							placeholder={reviewText.search}
						/>
					</div>

					{visibleSections.length === 0 ? (
						<p
							className="rounded-lg border border-dashed border-line-strong bg-surface p-4 text-center text-sm text-fg-secondary"
							role="status"
						>
							{items.length === 0
								? reviewText.noParameters
								: reviewText.noMatches}
						</p>
					) : (
						<ChecklistItemList
							// Remounts so the right sections are open after a filter change.
							key={`${filter}-${query ? "search" : "all"}`}
							variant="review"
							sections={visibleSections}
							showReviewer
							openSectionIds={openSectionIds}
							renderLink={(item, className, children) => (
								<Link
									to={DEALER_AUDIT_ROUTES.execution.item(audit.id, item.id)}
									className={className}
								>
									{children}
								</Link>
							)}
						/>
					)}
				</div>

				<div className="audit-sticky-footer sm:hidden">
					<div className="audit-sticky-footer-inner">
						<div className="w-full space-y-1 text-center">
							{leftHint}
							{summaryButton(true)}
						</div>
					</div>
				</div>
			</PageSectionLayout>
		);
	}

	// One primary action pinned to the bottom for a dealer who may submit; other
	// states keep the action card.
	const isDealerEditing = permissions.canSubmitSelfAssessment;
	const remaining = items.filter((item) => !isDone(item)).length;
	const footerAction = isDealerEditing ? (
		<Button
			type="button"
			text="Review & submit"
			Icon={Send}
			appearance="standard"
			variant="brand"
			size="lg"
			fullWidth
			disabled={items.length === 0 || remaining > 0}
			onClick={() => navigate(DEALER_AUDIT_ROUTES.audits.submit(audit.id))}
		/>
	) : null;
	const footer = footerAction ? (
		<div className="w-full space-y-1">
			{remaining > 0 ? (
				<p className="text-center text-xs text-fg-secondary" role="status">
					{remaining} item(s) left
				</p>
			) : null}
			{footerAction}
		</div>
	) : null;

	return (
		<PageSectionLayout className="audit-page">
			<header className="flex flex-wrap items-start gap-3">
				<PageNavigation
					variant="button"
					direction="back"
					ariaLabel={text.back}
					to={role === "DEALER" ? DEALER_AUDIT_ROUTES.myAudits : detailPath}
				/>
				<div className="min-w-0 flex-1">
					<h1 className="break-words text-xl font-semibold text-fg">
						{audit.dealerName}
					</h1>
					<p className="text-sm text-fg-secondary">
						{audit.auditNumber} · {formatPeriodLabel(audit.period)}
					</p>
				</div>
				<AuditStatusBadge status={audit.status} />
			</header>

			<div
				className={`audit-stack ${footer ? "audit-stack-pad-footer sm:pb-0" : ""}`}
			>
				<AuditReminderBanner reminders={reminders} />

				<Card variant="outlined" padding="compact">
					<AuditProgressSummary
						label={isReviewing ? text.reviewProgress : text.selfProgress}
						progress={progress}
					/>
				</Card>

				<FilterTabs
					items={tabs}
					value={filter}
					onChange={setFilter}
					ariaLabel={text.filterLabel}
					variant="soft"
				/>

				<SearchInput
					value={search}
					onChange={setSearch}
					placeholder="Search item or section"
				/>

				{visibleSections.length === 0 ? (
					<p className="rounded-lg border border-dashed border-line-strong bg-surface p-4 text-center text-sm text-fg-secondary">
						{items.length === 0
							? text.empty
							: search.trim()
								? "No items match your search."
								: text.emptyFiltered}
					</p>
				) : (
					<ChecklistItemList
						sections={visibleSections}
						showReviewer={permissions.canViewReviewerAssessment}
						renderLink={(item, className, children) => (
							<Link
								to={DEALER_AUDIT_ROUTES.execution.item(audit.id, item.id)}
								className={className}
							>
								{children}
							</Link>
						)}
					/>
				)}

				{footer ? (
					<div className="audit-inline-footer hidden sm:flex">{footer}</div>
				) : (
					<Card variant="outlined" title={text.actionsTitle} padding="compact">
						<AuditWorkflowActions
							audit={audit}
							items={items}
							permissions={permissions}
							onOpenChecklist={() => setFilter("ALL")}
							onOpenReport={() =>
								navigate(DEALER_AUDIT_ROUTES.audits.report(audit.id))
							}
							onJumpToItem={(itemId) =>
								navigate(DEALER_AUDIT_ROUTES.execution.item(audit.id, itemId))
							}
							onReAuditCreated={(newAuditId) =>
								navigate(DEALER_AUDIT_ROUTES.audits.detail(newAuditId))
							}
						/>
					</Card>
				)}
			</div>

			{footer ? (
				<div className="audit-sticky-footer sm:hidden">
					<div className="audit-sticky-footer-inner">{footer}</div>
				</div>
			) : null}
		</PageSectionLayout>
	);
}
