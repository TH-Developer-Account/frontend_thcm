// modules/audit/dealerAudit/pages/DealerAuditChecklistPage.tsx
//
// The parameters of one audit, grouped by section. Works for the dealer
// (self-assessment), the reviewer (review) and read-only viewers.

import { ListChecks, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { SearchInput } from "../../../../components/forms/SearchInput";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { dealerAuditContent as content } from "../dealer-audit.content";
import { getAssessmentMode } from "../dealer-audit.permissions";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes";
import { formatPeriodLabel } from "../dealer-audit.sla";
import type { DealerAuditSection } from "../dealer-audit.types";
import {
	flattenChecklistItems,
	getChecklistProgress,
	getReviewProgress,
	isItemReviewed,
	isChecklistItemComplete,
	isItemClarificationOpen,
} from "../../shared/execution/audit-execution.utils";
import {
	PageError,
	PageLoading,
	PageNoAccess,
} from "../cycle/components/AuditPageStates";
import AuditProgressSummary from "../../shared/execution/components/AuditProgressSummary";
import AuditReminderBanner from "../../shared/execution/components/AuditReminderBanner";
import AuditStatusBadge from "../components/AuditStatusBadge";
import AuditWorkflowActions from "../components/AuditWorkflowActions";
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
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils";

const text = content.ui.checklist;

type ChecklistFilter = "ALL" | "TODO" | "DONE";

export default function DealerAuditChecklistPage() {
	const { auditId } = useParams();
	const navigate = useNavigate();
	const { role } = useDealerAuditSession();
	const [filter, setFilter] = useState<ChecklistFilter>("ALL");
	const [search, setSearch] = useState("");

	const auditQuery = useDealerAudit(auditId);
	const checklistQuery = useDealerAuditChecklist(auditId);
	const audit = auditQuery.data;
	const permissions = useAuditPermissions(audit);
	const mode = getAssessmentMode(permissions);
	const reminders = useAuditReminders(
		audit,
		role === "DEALER" ? "DEALER" : "INTERNAL",
	);

	const sections = useMemo(
		() => checklistQuery.data?.sections ?? [],
		[checklistQuery.data],
	);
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

	// One primary action pinned to the bottom: the dealer submits, the reviewer
	// opens the summary. Other states keep the action card.
	const isDealerEditing = permissions.canSubmitSelfAssessment;
	const isReviewerDeciding = permissions.canSubmitReview;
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
	) : isReviewerDeciding ? (
		<Button
			type="button"
			text="Review summary"
			Icon={ListChecks}
			appearance="standard"
			variant="brand"
			size="lg"
			fullWidth
			onClick={() =>
				navigate(DEALER_AUDIT_ROUTES.audits.reviewSummary(audit.id))
			}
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
					to={
						role === "DEALER" ? DEALER_AUDIT_ROUTES.myAudits : detailPath
					}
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
