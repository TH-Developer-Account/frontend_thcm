// modules/audit/dealerAudit/components/AdminAuditView.tsx
//
// The admin (monitoring) view of one audit: who it is waiting on, the key
// numbers and the checklist on the left, people and activity on the right.
// The checklist is the same ChecklistItemList dealers and reviewers use; a
// parameter opens on the item page, which is read-only for admins.

import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Card from "../../../../components/common/Card";
import type { AlertVariant } from "../../../../components/common/common.types";
import {
	FilterDropdown,
	type FilterSection,
} from "../../../../components/common/FilterDropdown";
import { SearchInput } from "../../../../components/forms/SearchInput";
import { AuditLogSection } from "../../../../components/ui/audit";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { PageHeader } from "../../../../components/ui/PageHeader";
import type { PageNavigationProps } from "../../../../components/ui/PageNavigation/pageNavigation.types";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import DetailPageLayout from "../../../../layout/DetailPageLayout";
import {
	formatAuditDate,
	formatAuditDateTime,
	formatDaysDistance,
} from "../../shared/execution/audit-execution.format.ts";
import type {
	AuditChecklistItem,
	AuditChecklistSection,
	AuditReminder,
} from "../../shared/execution/audit-execution.types.ts";
import {
	calculateFinalTotals,
	calculateSelfTotals,
	flattenChecklistItems,
	getChecklistProgress,
	getReviewProgress,
	isChecklistItemComplete,
} from "../../shared/execution/audit-execution.utils.ts";
import AuditReminderBanner from "../../shared/execution/components/AuditReminderBanner";
import ChecklistItemList from "../../shared/execution/components/ChecklistItemList";
import {
	dealerAuditContent as content,
	formatDealerAuditMessage as format,
} from "../content/dealer-audit.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import type { DealerAudit } from "../types/dealer-audit.types.ts";
import { getScoreBand } from "../utils/admin-dashboard.logic.ts";
import type { DealerAuditPermissions } from "../utils/dealer-audit.permissions.ts";
import { getCalendarDaysUntil } from "../utils/dealer-audit.sla.ts";
import {
	DEALER_AUDIT_ACTION_MESSAGES,
	getAuditStatusLabel,
	getAuditWaitingOn,
	isAwaitingApprovalStatus,
	isClarificationStatus,
	isReportAvailableStatus,
	isSelfAssessmentOpenStatus,
	isSlaTrackedStatus,
	isTerminalAuditStatus,
} from "../utils/dealer-audit.status.ts";
import AuditStatusBadge, { AuditDueLabel } from "./AuditStatusBadge";
import AuditWorkflowActions from "./AuditWorkflowActions";

const text = content.ui.adminView;
const detailText = content.ui.detail;

type ParameterFilter = "ALL" | "PENDING" | "ANSWERED";
type ParameterSort = "CHECKLIST" | "LOWEST_SCORE" | "PENDING_FIRST";

const SORT_OPTIONS: { value: ParameterSort; label: string }[] = [
	{ value: "CHECKLIST", label: text.sortChecklist },
	{ value: "LOWEST_SCORE", label: text.sortLowestScore },
	{ value: "PENDING_FIRST", label: text.sortPendingFirst },
];

// FilterDropdown works with string[] values; sort keeps one of them selected.
type SortFilters = { sort: string[] };
const SORT_SECTIONS: FilterSection<SortFilters>[] = [
	{
		type: "checkbox",
		key: "sort",
		label: text.sortLabel,
		columns: 1,
		options: SORT_OPTIONS,
	},
];

/** Unanswered and unscored parameters sort after every scored one. */
const scoreRatio = (item: AuditChecklistItem): number =>
	item.isScored && item.self.score !== null && item.maxScore > 0
		? item.self.score / item.maxScore
		: Number.POSITIVE_INFINITY;

// ── Banner ────────────────────────────────────────────────────────────

interface BannerCopy {
	variant: AlertVariant;
	title: string;
	description: string;
}

function getBannerCopy(
	audit: DealerAudit,
	items: readonly AuditChecklistItem[] | undefined,
): BannerCopy {
	const { status } = audit;
	const waitingOn = getAuditWaitingOn(status);

	let title =
		waitingOn === "DEALER"
			? text.waitingDealer
			: waitingOn === "REVIEWER"
				? text.waitingReviewer
				: waitingOn === "APPROVER"
					? text.waitingApprover
					: getAuditStatusLabel(status);
	let variant: AlertVariant = "info";

	// Deadline is only meaningful while the dealer holds the audit.
	const days = isSlaTrackedStatus(status)
		? getCalendarDaysUntil(audit.dueAt)
		: null;
	if (days !== null) {
		const due =
			days < 0
				? format(text.overdueBy, { distance: formatDaysDistance(days) })
				: days === 0
					? text.dueToday
					: days === 1
						? text.dueTomorrow
						: format(text.dueIn, { distance: formatDaysDistance(days) });
		title = `${title} · ${due}, ${formatAuditDate(audit.dueAt)}`;
		variant = days <= 1 ? "error" : "warning";
	}

	let description = "";
	if (isSelfAssessmentOpenStatus(status)) {
		if (items) {
			const { completed, total } = getChecklistProgress(items);
			description =
				completed === total
					? format(text.allAnsweredNotSubmitted, { total })
					: format(text.unanswered, { count: total - completed, total });
		}
	} else if (isClarificationStatus(status)) {
		description = format(text.clarificationOpen, {
			count: audit.openClarificationCount,
		});
	} else if (waitingOn === "REVIEWER") {
		if (audit.reviewSubmitted) {
			description = text.reviewSubmitted;
		} else if (items) {
			const { completed, total } = getReviewProgress(items);
			description = format(text.reviewedCount, { completed, total });
		}
	} else if (isAwaitingApprovalStatus(status)) {
		description = text.awaitingDecision;
	} else if (audit.finalScoreSource === "SELF_AUTO") {
		variant = "warning";
		description = detailText.autoFinalizedDescription;
	} else if (isReportAvailableStatus(status)) {
		variant = "success";
		description = audit.closedAt
			? format(text.completedOn, { date: formatAuditDate(audit.closedAt) })
			: text.finalInReport;
	} else {
		variant = status === "CANCELLED" ? "info" : "error";
		description = text.noFurtherAction;
	}

	return { variant, title, description };
}

// ── KPI tones ─────────────────────────────────────────────────────────

type MetricTone = ComponentProps<typeof MetricCard>["tone"];

/** Same bands as the dashboards: 75% and up good, 60–74% fair, below poor. */
const getFinalScoreTone = (percent: number): MetricTone => {
	const band = getScoreBand(percent);
	return band === "poor" ? "danger" : band === "fair" ? "warning" : "success";
};

// ── Small pieces ──────────────────────────────────────────────────────

function Detail({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="min-w-0">
			<dt className="text-xs font-medium text-fg-secondary">{label}</dt>
			<dd className="break-words text-sm font-medium text-fg">{children}</dd>
		</div>
	);
}

// ── View ──────────────────────────────────────────────────────────────

interface AdminAuditViewProps {
	audit: DealerAudit;
	permissions: DealerAuditPermissions;
	/** undefined while the checklist loads (or if it failed). */
	sections: readonly AuditChecklistSection[] | undefined;
	isChecklistLoading: boolean;
	reminders: readonly AuditReminder[];
	/** Back button, rendered by PageHeader. */
	navigation: PageNavigationProps;
	/** Checklist load error, rendered where the parameters would be. */
	checklistError: ReactNode;
	onNavigate: (path: string) => void;
}

export default function AdminAuditView({
	audit,
	permissions,
	sections,
	isChecklistLoading,
	reminders,
	navigation,
	checklistError,
	onNavigate,
}: AdminAuditViewProps) {
	const [filter, setFilter] = useState<ParameterFilter>("ALL");
	const [search, setSearch] = useState("");
	const [sort, setSort] = useState<ParameterSort>("CHECKLIST");

	// Single choice: take the newly ticked option; unticking restores the default.
	const handleSortChange = ({ sort: next = [] }: Partial<SortFilters>) => {
		const picked = next.find((value) => value !== sort);
		setSort(
			SORT_OPTIONS.find((option) => option.value === picked)?.value ??
				"CHECKLIST",
		);
	};

	const items = useMemo(
		() => (sections ? flattenChecklistItems(sections) : undefined),
		[sections],
	);

	const answered = items?.filter(isChecklistItemComplete).length ?? 0;
	const total = items?.length ?? 0;

	// Filter and sort inside each section, which is how the list is grouped.
	const visibleSections = useMemo<AuditChecklistSection[]>(() => {
		const term = search.trim().toLowerCase();
		return (sections ?? [])
			.map((section) => {
				const matches = section.items.filter((item) => {
					const isComplete = isChecklistItemComplete(item);
					if (filter === "ANSWERED" && !isComplete) return false;
					if (filter === "PENDING" && isComplete) return false;
					return (
						!term ||
						`${item.sequence}. ${item.title} ${section.name}`
							.toLowerCase()
							.includes(term)
					);
				});
				// Array.sort is stable, so ties keep checklist order.
				if (sort === "LOWEST_SCORE") {
					matches.sort((a, b) => {
						const left = scoreRatio(a);
						const right = scoreRatio(b);
						return left === right ? 0 : left < right ? -1 : 1;
					});
				}
				if (sort === "PENDING_FIRST") {
					matches.sort(
						(a, b) =>
							Number(isChecklistItemComplete(a)) -
							Number(isChecklistItemComplete(b)),
					);
				}
				return { ...section, items: matches };
			})
			.filter((section) => section.items.length > 0);
	}, [filter, search, sections, sort]);

	const banner = getBannerCopy(audit, items);
	const selfTotals = items ? calculateSelfTotals(items) : null;
	const hasFinalScore =
		isReportAvailableStatus(audit.status) ||
		isAwaitingApprovalStatus(audit.status);
	const finalTotals =
		items && hasFinalScore ? calculateFinalTotals(items) : null;
	const photoTotal =
		items?.reduce((sum, item) => sum + item.self.evidence.length, 0) ?? 0;
	const loadingState = isChecklistLoading ? "loading" : undefined;

	// Unanswered is only a failure once the dealer can no longer answer.
	const answeredTone: MetricTone =
		total === 0
			? "brand"
			: answered === total
				? "success"
				: isTerminalAuditStatus(audit.status)
					? "danger"
					: "warning";
	// No verdict colour until the score is approved: purple while it can still
	// come, slate once it never will.
	const finalTone: MetricTone = !finalTotals
		? isTerminalAuditStatus(audit.status)
			? "blocked"
			: "pending"
		: isAwaitingApprovalStatus(audit.status)
			? "pending"
			: getFinalScoreTone(finalTotals.percent);

	// The due reminder is already said by the banner; keep the period ones.
	const periodReminders = reminders.filter((reminder) =>
		reminder.id.startsWith("period-"),
	);

	const hasActions =
		permissions.canReassignReviewer ||
		permissions.canReAudit ||
		permissions.canChangeDueDate ||
		permissions.canDownloadReport ||
		permissions.canApprove ||
		permissions.canReject;

	return (
		<div
			className={`audit-stack ${hasActions ? "audit-stack-pad-footer" : ""}`}
		>
			<PageHeader
				navigation={navigation}
				headerText={audit.dealerName}
				status={<AuditStatusBadge status={audit.status} />}
				// metaItems={[
				// 	{ label: detailText.dealer, value: audit.dealerCode },
				// 	{ value: formatPeriodLabel(audit.period) },
				// 	{ value: `${audit.templateName} v${audit.templateVersion}` },
				// 	{
				// 		label: detailText.reviewer,
				// 		value: audit.assignedReviewer?.name,
				// 	},
				// ]}
				// Right of the title on web, pinned to the bottom on phones.
				headerChildren={
					hasActions ? (
						<div className="audit-overview-actions">
							<AuditWorkflowActions
								audit={audit}
								items={items}
								permissions={permissions}
								onOpenChecklist={() =>
									onNavigate(DEALER_AUDIT_ROUTES.execution.checklist(audit.id))
								}
								onOpenReport={() =>
									onNavigate(DEALER_AUDIT_ROUTES.audits.report(audit.id))
								}
								onJumpToItem={(itemId) =>
									onNavigate(
										DEALER_AUDIT_ROUTES.execution.item(audit.id, itemId),
									)
								}
								onReAuditCreated={(newAuditId) =>
									onNavigate(DEALER_AUDIT_ROUTES.audits.detail(newAuditId))
								}
							/>
						</div>
					) : null
				}
			/>
			<Alert
				type="banner"
				variant={banner.variant}
				titleAs="h2"
				title={banner.title}
				description={banner.description}
			/>
			<DetailPageLayout>
				<DetailPageLayout.Body className="gap-3">
					<DetailPageLayout.Main className="flex flex-col gap-3">
						{!isTerminalAuditStatus(audit.status) ? (
							<AuditReminderBanner reminders={periodReminders} />
						) : null}

						<MetricGrid
							variant="accent"
							aria-label={text.summaryLabel}
							className={`audit-overview-metrics ${hasFinalScore ? "" : "audit-overview-metrics-no-final"}`}
						>
							<MetricCard
								label={text.answered}
								value={items ? `${answered}/${total}` : undefined}
								state={loadingState}
								tone={answeredTone}
							/>
							<MetricCard
								label={text.dealerScore}
								value={
									selfTotals
										? `${selfTotals.obtained}/${selfTotals.max}`
										: undefined
								}
								description={selfTotals ? `${selfTotals.percent}%` : undefined}
								state={loadingState}
								tone="info"
							/>
							<MetricCard
								label={text.photos}
								value={items ? photoTotal : undefined}
								state={loadingState}
								tone="teal"
							/>
							<MetricCard
								label={text.finalScore}
								value={
									finalTotals
										? `${finalTotals.obtained}/${finalTotals.max}`
										: "—"
								}
								description={
									finalTotals
										? isAwaitingApprovalStatus(audit.status)
											? `${finalTotals.percent}% · ${text.notYetApproved}`
											: `${finalTotals.percent}%`
										: isTerminalAuditStatus(audit.status)
											? text.notAvailable
											: text.afterReview
								}
								tone={finalTone}
							/>
						</MetricGrid>

						{checklistError}
						<Card
							title={
								<FilterTabs<ParameterFilter>
									variant="soft"
									ariaLabel={text.filterLabel}
									value={filter}
									onChange={setFilter}
									items={[
										{ value: "ALL", label: text.filterAll, count: total },
										{
											value: "PENDING",
											label: text.filterPending,
											count: total - answered,
										},
										{
											value: "ANSWERED",
											label: text.filterAnswered,
											count: answered,
										},
									]}
								/>
							}
							actions={
								<div className="flex flex-row gap-2">
									<SearchInput
										value={search}
										onChange={setSearch}
										placeholder={text.searchPlaceholder}
										containerClassName="w-full"
									/>
									<FilterDropdown<SortFilters>
										className="w-auto"
										ariaLabel={text.sortLabel}
										filters={{ sort: [sort] }}
										sections={SORT_SECTIONS}
										activeFilterCount={sort === "CHECKLIST" ? 0 : 1}
										onChange={handleSortChange}
										onClearAll={() => setSort("CHECKLIST")}
									/>
								</div>
							}
						>
							{items ? (
								<>
									{visibleSections.length === 0 ? (
										<p
											className="rounded-lg border border-dashed border-line-strong bg-surface p-4 text-center text-sm text-fg-secondary"
											role="status"
										>
											{total === 0 ? text.noParameters : text.noMatches}
										</p>
									) : (
										<ChecklistItemList
											sections={visibleSections}
											showReviewer={permissions.canViewReviewerAssessment}
											renderLink={(item, className, children) => (
												<Link
													to={DEALER_AUDIT_ROUTES.execution.item(
														audit.id,
														item.id,
													)}
													className={className}
												>
													{children}
												</Link>
											)}
										/>
									)}
								</>
							) : isChecklistLoading ? (
								<p className="text-sm text-fg-secondary" role="status">
									{detailText.loadingChecklist}
								</p>
							) : null}
						</Card>
					</DetailPageLayout.Main>

					<DetailPageLayout.Side
						label={text.peopleTitle}
						sticky={false}
						className="gap-3"
					>
						<Card variant="outlined" title={text.peopleTitle} padding="compact">
							<dl className="grid grid-cols-2 gap-3">
								<Detail label={detailText.reviewer}>
									{audit.assignedReviewer?.name ?? "—"}
								</Detail>
								<Detail label={detailText.due}>
									<AuditDueLabel status={audit.status} dueAt={audit.dueAt} />
								</Detail>
								<Detail label={detailText.submittedAt}>
									{formatAuditDateTime(audit.submittedAt)}
								</Detail>
								<Detail label={detailText.closedAt}>
									{formatAuditDate(audit.closedAt)}
								</Detail>
								<Detail label={detailText.location}>
									{audit.location || "—"}
								</Detail>
							</dl>
						</Card>

						{permissions.canViewHistory ? (
							<Card
								variant="outlined"
								title={text.activityTitle}
								padding="compact"
							>
								<AuditLogSection
									subjectType="DEALER_AUDIT_INSTANCE"
									subjectId={audit.id}
									entityName="dealer audit"
									actionMessages={DEALER_AUDIT_ACTION_MESSAGES}
									refreshKey={audit.status}
								/>
							</Card>
						) : null}
					</DetailPageLayout.Side>
				</DetailPageLayout.Body>
			</DetailPageLayout>
		</div>
	);
}
