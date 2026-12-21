// modules/audit/dealerAudit/pages/AdminAuditDashboard.tsx
//
// Admin / audit-manager landing page. KPIs on top. The main column has the
// needs-action list (top 5, with See all) and the upcoming audits (next 30
// days) side by side at the same height, then the reviewer and dealer load
// cards. The right column has the due-date calendar, the status mix bar and
// the score distribution. Counts and lists are computed in the browser from
// the audit list.

import {
	AlertTriangle,
	Building2,
	BellRing,
	CheckCircle2,
	Eye,
	FileCheck2,
	Hourglass,
	ListChecks,
	Plus,
	UserCog,
	ArrowRight,
	ExternalLink,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import ActionMenu from "../../../../components/common/ActionMenu";
import Button from "../../../../components/common/Button";
import Badge from "../../../../components/common/Badge";
import Card from "../../../../components/common/Card";
import { CardEmpty } from "../../../../components/ui/CardSkeleton";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import { PageHeader } from "../../../../components/ui/PageHeader";
import DetailPageLayout from "../../../../layout/DetailPageLayout";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import {
	formatAuditDate,
	formatPercent,
	formatDaysDistance,
} from "../../shared/execution/audit-execution.format.ts";
import {
	auditExecutionContent as executionContent,
	formatAuditMessage,
} from "../../shared/execution/audit-execution.content.ts";
import {
	canRemindAudit,
	computeTrackerSummary,
} from "../utils/dealer-cycle.logic.ts";
import {
	formatPeriodLabel,
	getCalendarDaysUntil,
} from "../utils/dealer-audit.sla.ts";
import { useSendReminders } from "../hooks/useDealerCycle";
import AuditCalendar, { dayLabel } from "../components/AuditCalendar";
import SimpleViewTable from "../../../../components/ui/tables/SimpleViewTable";
import DonutChart, {
	type DonutSlice,
} from "../../shared/components/DonutChart";
import {
	adminDashboardContent as content,
	formatDashboardText as format,
} from "../content/admin-dashboard.content.ts";
import { adminLoadContent as load } from "../content/admin-load.content.ts";
import {
	buildScoreBands,
	buildStatusMix,
	countUnscoredAudits,
	getDueUrgency,
	getUpcomingAudits,
	getNeedsAction,
	getStatusTone,
	groupByDueDay,
	localDayKey,
	TONE_HEX,
	SCORE_BAND_HEX,
	STATUS_MIX_HEX,
	UNSCORED_HEX,
} from "../utils/admin-dashboard.logic.ts";
import {
	flattenDealerRows,
	getAuditStage,
	getDealerLoadZones,
	getLoadSummary,
	getReviewerSummaries,
} from "../utils/dashboard-load.logic.ts";
import { ReassignReviewerDialog } from "../components/AuditWorkflowDialogs";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import {
	getAuditStatusLabel,
	getAuditWaitingOn,
	isReportAvailableStatus,
	isTerminalAuditStatus,
} from "../utils/dealer-audit.status.ts";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import { useReassignReviewer } from "../hooks/useDealerAuditMutations";
import { useAdminDashboardAudits } from "../hooks/useAdminDashboardAudits";
import { useDealerAuditSession } from "../hooks/useDealerAuditAccess";
import { AuditStatusCell } from "../components/AuditLoadTables";
import { DealerLoadCard, ReviewerLoadCard } from "../components/AdminLoadCards";

/** Needs-action rows shown on the dashboard. The rest are one click away. */
const NEEDS_ACTION_LIMIT = 5;
const DASH = content.common.dash;
/** Right column width from 1024px up. Narrower than the layout default. */
const SIDE_WIDTH = "20rem";

const NAME_BUTTON =
	"min-w-0 max-w-full break-words text-left font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Row colour per stage, as in the approved design. */
const STAGE_HEX: Record<ReturnType<typeof getAuditStage>, string> = {
	NOT_STARTED: "#9CA3AF",
	DEALER_FILLING: "#0891B2",
	AWAITING_REVIEW: "#C2410C",
	IN_REVIEW: "#2563EB",
	DEALER_CLARIFICATION: "#B45309",
	AWAITING_APPROVAL: "#7C3AED",
	CLOSED: "#15803D",
};

/** Audit row inside the day card: tinted, with a coloured left bar. */
const DAY_ROW =
	"flex w-full items-center justify-between gap-2 rounded-md border-l-[3px] px-2.5 py-2 text-left text-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus";

/** Overdue rows take the red regardless of stage. */
const OVERDUE_HEX = "#B91C1C";

function ListError({
	message,
	onRetry,
}: {
	message: string | null;
	onRetry: () => void;
}) {
	return (
		<Alert
			variant="error"
			type="banner"
			title={content.common.listError}
			description={message ?? undefined}
			primaryAction={{ label: content.common.retry, onClick: onRetry }}
		/>
	);
}

export default function AdminAuditDashboard() {
	const navigate = useNavigate();
	const { permissions } = useDealerAuditSession();
	const audits = useAdminDashboardAudits();
	const reminders = useSendReminders();
	const reassign = useReassignReviewer();

	const [reassignTarget, setReassignTarget] =
		useState<DealerAuditListItem | null>(null);
	const [actionError, setActionError] = useState<string | null>(null);
	const [selectedDay, setSelectedDay] = useState<string>(() =>
		localDayKey(new Date()),
	);

	const listReady = !audits.isLoading && !audits.isError;
	const canManage = permissions.canAssignAudit;
	const canReassign = permissions.canReassignReviewer;

	// Derived from the list. Recomputed when the list changes.
	const derived = useMemo(() => {
		const now = new Date();
		const tracker = computeTrackerSummary(audits.items, now);
		return {
			now,
			reviewers: getReviewerSummaries(audits.items, now),
			dealerRows: flattenDealerRows(getDealerLoadZones(audits.items, now)),
			summary: getLoadSummary(audits.items, now),
			needsAction: getNeedsAction(audits.items, now),
			scoreBands: buildScoreBands(audits.items),
			unscoredCount: countUnscoredAudits(audits.items),
			tracker,
			average: tracker.averageScorePercent,
			upcoming: getUpcomingAudits(audits.items, now),
		};
	}, [audits.items]);

	const dayGroups = useMemo(() => groupByDueDay(audits.items), [audits.items]);
	const dayAudits = useMemo(
		() => dayGroups.get(selectedDay) ?? [],
		[dayGroups, selectedDay],
	);
	const dayStatusSlices: DonutSlice[] = useMemo(
		() =>
			buildStatusMix(computeTrackerSummary(dayAudits, new Date())).map(
				(entry) => ({
					key: entry.key,
					label: content.statusMix.labels[entry.key],
					value: entry.value,
					color: STATUS_MIX_HEX[entry.key],
				}),
			),
		[dayAudits],
	);

	/** Relative due text for a needs-action row: overdue, due today, or due in N days. */
	const dueText = (audit: DealerAuditListItem): string => {
		const days = getCalendarDaysUntil(audit.dueAt, derived.now);
		if (days === null) return DASH;
		if (days < 0) {
			return formatAuditMessage(executionContent.due.overdueBy, {
				distance: formatDaysDistance(days),
			});
		}
		if (days === 0) return executionContent.due.dueToday;
		return formatAuditMessage(executionContent.due.dueIn, {
			distance: formatDaysDistance(days),
		});
	};

	/** Badge tone for a due date: red when overdue, amber when due soon, blue otherwise. */
	const dueTone = (
		audit: DealerAuditListItem,
	): "danger" | "warning" | "info" | "neutral" => {
		if (!audit.dueAt) return "neutral";
		const urgency = getDueUrgency(audit, derived.now);
		if (urgency === "overdue") return "danger";
		if (urgency === "soon") return "warning";
		return "info";
	};

	const openAudit = (audit: DealerAuditListItem): void => {
		// Some router versions type navigate() as returning Promise<void>;
		// discard it explicitly so it is not returned from a void function.
		void navigate(DEALER_AUDIT_ROUTES.audits.detail(audit.id));
	};

	const remindOne = (audit: DealerAuditListItem): void => {
		setActionError(null);
		reminders.mutate(
			{ auditIds: [audit.id] },
			{
				onError: (error) =>
					setActionError(getAuditActionErrorMessage(error, "reminder")),
			},
		);
	};

	/** One menu per row with every action the user may take. */
	const renderRowActions = (audit: DealerAuditListItem) => {
		const canRemind = canManage && canRemindAudit(audit);
		return (
			<div className="flex items-center justify-end gap-1.5">
				<ActionMenu<DealerAuditListItem>
					row={audit}
					actions={[
						{
							id: "open",
							label: content.rowActions.open,
							Icon: Eye,
							onClick: () => openAudit(audit),
						},
						{
							id: "remind",
							label: content.rowActions.remind,
							Icon: BellRing,
							hidden: !canRemind,
							onClick: () => remindOne(audit),
						},
						{
							id: "reassign",
							label: audit.assignedReviewer
								? content.rowActions.changeReviewer
								: content.rowActions.assignReviewer,
							Icon: UserCog,
							hidden: !canReassign || isTerminalAuditStatus(audit.status),
							onClick: () => setReassignTarget(audit),
						},
						{
							id: "report",
							label: content.rowActions.viewReport,
							Icon: FileCheck2,
							hidden: !isReportAvailableStatus(audit.status),
							onClick: () =>
								void navigate(DEALER_AUDIT_ROUTES.audits.report(audit.id)),
						},
					]}
					ariaLabel={format(content.rowActions.more, {
						dealer: audit.dealerName,
					})}
				/>
			</div>
		);
	};

	const scoredCount = derived.scoreBands.reduce(
		(sum, band) => sum + band.count,
		0,
	);
	// Every band plus a grey "not scored yet" arc, so the ring covers all audits.
	const scoreSlices: DonutSlice[] = [
		...derived.scoreBands.map((band) => ({
			key: band.key,
			label: content.scoreDistribution.labels[band.key],
			value: band.count,
			color: SCORE_BAND_HEX[band.key],
		})),
		{
			key: "unscored",
			label: content.scoreDistribution.unscored,
			value: derived.unscoredCount,
			color: UNSCORED_HEX,
		},
	];

	const { summary } = derived;

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Dashboard",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "Dashboard" },
					],
					separator: "›",
				}}
				headerText={content.header.title}
				headerChildren={
					<>
						{permissions.canCreateAudit ? (
							<div className="flex justify-end">
								<Button
									type="button"
									text={content.newCycle}
									Icon={Plus}
									appearance="standard"
									variant="brand"
									onClick={() => navigate(DEALER_AUDIT_ROUTES.cycles.create)}
								/>
							</div>
						) : null}
					</>
				}
			/>

			<DetailPageLayout className="mt-2">
				<DetailPageLayout.Body>
					<DetailPageLayout.Main className="flex flex-col gap-4">
						<MetricGrid variant="soft" aria-label={content.header.title}>
							<MetricCard
								label={load.kpi.open.label}
								value={listReady ? String(summary.open) : undefined}
								state={listReady ? undefined : "loading"}
								description={format(load.kpi.open.hint, {
									total: summary.total,
								})}
								tone="info"
								Icon={ListChecks}
							/>
							<MetricCard
								label={load.kpi.withReviewer.label}
								value={listReady ? String(summary.withReviewer) : undefined}
								state={listReady ? undefined : "loading"}
								description={format(load.kpi.withReviewer.hint, {
									unassigned: summary.unassigned,
								})}
								tone="pending"
								Icon={Hourglass}
							/>
							<MetricCard
								label={load.kpi.withDealer.label}
								value={listReady ? String(summary.withDealer) : undefined}
								state={listReady ? undefined : "loading"}
								description={format(load.kpi.withDealer.hint, {
									clarification: summary.clarification,
								})}
								tone="info"
								Icon={Building2}
							/>
							<MetricCard
								label={load.kpi.pastDue.label}
								value={listReady ? String(summary.pastDue) : undefined}
								state={listReady ? undefined : "loading"}
								description={load.kpi.pastDue.hint}
								tone={summary.pastDue > 0 ? "danger" : "default"}
								Icon={AlertTriangle}
								onClick={() =>
									void navigate(
										`${DEALER_AUDIT_ROUTES.trackerByDealer}?focus=PAST_DUE`,
									)
								}
							/>
						</MetricGrid>

						{audits.isError ? (
							<ListError
								message={audits.errorMessage}
								onRetry={() => void audits.refetch()}
							/>
						) : (
							<div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-4">
								<ReviewerLoadCard
									reviewers={derived.reviewers}
									loading={audits.isLoading}
									onViewAll={() =>
										void navigate(DEALER_AUDIT_ROUTES.trackerByReviewer)
									}
								/>
								<DealerLoadCard
									rows={derived.dealerRows}
									showFilters={false}
									loading={audits.isLoading}
									onViewAll={() =>
										void navigate(DEALER_AUDIT_ROUTES.trackerByDealer)
									}
									onOpenAudit={(auditId) =>
										void navigate(DEALER_AUDIT_ROUTES.audits.detail(auditId))
									}
								/>
							</div>
						)}

						{/* Needs action and upcoming audits side by side at the same height. Stacks when the main column is narrow. */}
						<div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,30rem),1fr))] gap-4">
							<Card
								variant="default"
								padding="default"
								className="h-full [&>div]:flex [&>div]:flex-1 [&>div]:flex-col"
								title={content.needsAction.title}
								bodyClassName="flex flex-col"
								// subtitle={content.needsAction.subtitle}
								actions={
									<>
										<Button
											type="button"
											text={content.listTools.seeAll}
											appearance="standard"
											variant="outline"
											Icon={ArrowRight}
											iconPosition="right"
											onClick={() =>
												void navigate(DEALER_AUDIT_ROUTES.trackerByDealer)
											}
										/>
									</>
								}
								footer={
									<div className="flex items-center justify-between gap-3 text-sm">
										<span className="text-fg-secondary">
											{format(content.needsAction.showing, {
												shown: Math.min(
													NEEDS_ACTION_LIMIT,
													derived.needsAction.length,
												),
												total: derived.needsAction.length,
											})}
										</span>
									</div>
								}
							>
								{audits.isLoading ? (
									<p
										role="status"
										className="py-6 text-center text-sm text-fg-secondary"
									>
										{content.common.loading}
									</p>
								) : derived.needsAction.length === 0 ? (
									<CardEmpty
										Icon={CheckCircle2}
										iconColor="var(--feedback-success-fg)"
										align="center"
										title={content.needsAction.empty}
										description={content.needsAction.emptyHelp}
									/>
								) : (
									<div className="flex min-h-0 flex-1 flex-col gap-2">
										<ul
											className="flex min-h-0 flex-1 flex-col gap-2"
											aria-label={content.needsAction.title}
										>
											{derived.needsAction
												.slice(0, NEEDS_ACTION_LIMIT)
												.map((audit) => {
													const overdue =
														getDueUrgency(audit, derived.now) === "overdue";
													const stage = getAuditStage(audit.status);
													const waiting = getAuditWaitingOn(audit.status);
													const hex = overdue ? OVERDUE_HEX : STAGE_HEX[stage];
													return (
														<li
															key={audit.id}
															className="grid min-h-[3rem] flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg border border-line border-l-4 bg-surface px-3 py-2 text-[13px] sm:grid-cols-[112px_minmax(0,1fr)_124px_40px] sm:gap-2 sm:py-0"
															style={{ borderLeftColor: hex }}
														>
															<span
																className="order-1 truncate font-semibold"
																style={{ color: hex }}
															>
																{overdue
																	? content.needsAction.overdue
																	: load.stages[stage]}
															</span>

															<span className="order-3 truncate text-fg-secondary sm:order-2">
																{waiting ? load.waitingOn[waiting] : DASH}
															</span>
															<span
																className="order-2 min-w-0 sm:order-3"
																title={formatAuditDate(audit.dueAt, DASH)}
															>
																<Badge
																	text={dueText(audit)}
																	variant={dueTone(audit)}
																	size="sm"
																	className="max-w-full whitespace-nowrap"
																/>
															</span>
															<span className="order-4 flex justify-end">
																<Button
																	type="button"
																	Icon={ExternalLink}
																	size="sm"
																	appearance="icon"
																	variant="outline"
																	aria-label={format(content.needsAction.open, {
																		dealer: audit.dealerName,
																	})}
																	onClick={() => openAudit(audit)}
																/>
															</span>
														</li>
													);
												})}
										</ul>
									</div>
								)}
							</Card>

							{audits.isError ? null : (
								<Card
									variant="outlined"
									padding="default"
									className="h-full"
									title={content.upcoming.title}
									// subtitle={content.upcoming.tableLabel}
									actions={
										<Button
											type="button"
											text={content.listTools.seeAll}
											appearance="standard"
											variant="outline"
											Icon={ArrowRight}
											iconPosition="right"
											onClick={() =>
												void navigate(DEALER_AUDIT_ROUTES.trackerByDealer)
											}
										/>
									}
								>
									<SimpleViewTable<DealerAuditListItem>
										data={derived.upcoming}
										getRowId={(audit) => audit.id}
										loading={audits.isLoading}
										emptyTitle={content.upcoming.empty}
										emptyDescription=""
										ariaLabel={content.upcoming.tableLabel}
										columns={[
											{
												key: "due",
												header: content.upcoming.columns.due,
												width: "7rem",
												render: (audit) => formatAuditDate(audit.dueAt, DASH),
											},
											{
												key: "dealer",
												header: content.upcoming.columns.dealer,
												render: (audit) => (
													<button
														type="button"
														className={NAME_BUTTON}
														onClick={() => openAudit(audit)}
													>
														{audit.dealerName}
													</button>
												),
											},
											{
												key: "period",
												className: "hidden md:table-cell",
												header: content.upcoming.columns.period,
												width: "8rem",
												render: (audit) => formatPeriodLabel(audit.period),
											},
											{
												key: "status",
												header: content.upcoming.columns.status,
												render: (audit) => (
													<AuditStatusCell status={audit.status} />
												),
											},
											{
												key: "reviewer",
												className: "hidden md:table-cell",
												header: content.upcoming.columns.reviewer,
												render: (audit) =>
													audit.assignedReviewer?.name ??
													content.upcoming.noReviewer,
											},
											{
												key: "actions",
												header: "",
												align: "right",
												width: "4.5rem",
												render: (audit) => renderRowActions(audit),
											},
										]}
									/>
								</Card>
							)}
						</div>

						{actionError ? <Alert variant="error" title={actionError} /> : null}
					</DetailPageLayout.Main>

					<DetailPageLayout.Side
						label={content.header.title}
						width={SIDE_WIDTH}
						sticky={false}
						className="flex flex-col gap-4"
					>
						<>
							<Card variant="outlined" padding="default">
								<AuditCalendar
									audits={audits.items}
									loading={audits.isLoading}
									errorMessage={audits.errorMessage}
									onRetry={() => void audits.refetch()}
									onOpenAudit={openAudit}
									selectedKey={selectedDay}
									onSelectDay={setSelectedDay}
									showDayList={false}
								/>
							</Card>

							<Card
								variant="outlined"
								padding="default"
								title={dayLabel(selectedDay)}
								actions={
									<span className="text-sm tabular-nums text-fg-secondary">
										{format(content.statusMix.total, {
											count: dayAudits.length,
										})}
									</span>
								}
							>
								{!listReady ? (
									<p
										role="status"
										className="py-6 text-center text-sm text-fg-secondary"
									>
										{content.common.loading}
									</p>
								) : dayAudits.length === 0 ? (
									<p className="py-6 text-center text-sm text-fg-secondary">
										{content.calendar.dayEmpty}
									</p>
								) : (
									<div className="flex flex-col gap-3">
										<div
											aria-hidden="true"
											className="flex h-3.5 overflow-hidden rounded-full"
										>
											{dayStatusSlices
												.filter((slice) => slice.value > 0)
												.map((slice) => (
													<div
														key={slice.key}
														title={`${slice.label}: ${slice.value}`}
														style={{
															flex: slice.value,
															backgroundColor: slice.color,
														}}
													/>
												))}
										</div>
										<ul
											aria-label={content.statusMix.title}
											className="grid grid-cols-1 gap-x-3 gap-y-1.5 text-sm sm:grid-cols-2"
										>
											{dayStatusSlices.map((slice) => (
												<li
													key={slice.key}
													className="flex items-center justify-between gap-2"
												>
													<span className="flex min-w-0 items-center gap-1.5">
														<span
															aria-hidden="true"
															className="h-2 w-2 shrink-0 rounded-full"
															style={{ backgroundColor: slice.color }}
														/>
														<span className="truncate">{slice.label}</span>
													</span>
													<b className="tabular-nums">{slice.value}</b>
												</li>
											))}
										</ul>
										<ul className="flex flex-col gap-1.5 border-t border-line pt-3">
											{dayAudits.map((audit) => {
												const tone = getStatusTone(audit, derived.now);
												return (
													<li key={audit.id}>
														<button
															type="button"
															className={DAY_ROW}
															style={{
																borderLeftColor: TONE_HEX[tone],
																backgroundColor: `${TONE_HEX[tone]}0d`,
															}}
															onClick={() => openAudit(audit)}
														>
															<span className="truncate font-medium text-fg">
																{audit.dealerName}
															</span>
															<span className="shrink-0 text-xs text-fg-secondary">
																{getAuditStatusLabel(audit.status)}
															</span>
														</button>
													</li>
												);
											})}
										</ul>
									</div>
								)}
							</Card>

							<Card
								variant="outlined"
								padding="default"
								title={content.scoreDistribution.title}
								actions={
									<span className="text-sm tabular-nums text-fg-secondary">
										{derived.average === null
											? DASH
											: format(content.scoreDistribution.average, {
													score: formatPercent(derived.average),
												})}
									</span>
								}
							>
								<DonutChart
									exportLabels={load.export}
									slices={scoreSlices}
									centerValue={
										listReady
											? `${scoredCount} of ${audits.items.length}`
											: DASH
									}
									centerLabel={content.scoreDistribution.centerLabel}
									ariaLabel={content.scoreDistribution.title}
									emptyLabel={
										listReady
											? content.scoreDistribution.empty
											: content.common.loading
									}
								/>
							</Card>
						</>
					</DetailPageLayout.Side>
				</DetailPageLayout.Body>
			</DetailPageLayout>

			<ReassignReviewerDialog
				open={reassignTarget !== null}
				currentReviewerId={reassignTarget?.assignedReviewer?.id ?? null}
				onClose={() => setReassignTarget(null)}
				onSubmit={async ({ reviewerId, reason }) => {
					if (!reassignTarget) return;
					await reassign.mutateAsync({
						auditId: reassignTarget.id,
						reviewerId,
						reason,
					});
				}}
			/>
		</PageSectionLayout>
	);
}
