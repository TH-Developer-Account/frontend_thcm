// modules/audit/dealerAudit/pages/AdminAuditDashboard.tsx
//
// Admin / audit-manager landing page. The four metric cards choose the list
// shown under them (upcoming, pending, completed, overdue). Every row has one
// primary action and a menu for the rest. Counts come from the server
// summary; lists are computed in the browser from the audit list.

import {
	AlertTriangle,
	BellRing,
	CalendarClock,
	CheckCircle2,
	ArrowRight,
	Eye,
	FileCheck2,
	Hourglass,
	MapPin,
	Plus,
	UserCog,
	Users,
	type LucideIcon,
} from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import ActionMenu from "../../../../components/common/ActionMenu";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { SearchInput } from "../../../../components/forms/SearchInput";
import SelectInput from "../../../../components/forms/SelectInput";
import { CardEmpty } from "../../../../components/ui/CardSkeleton";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";

import { PageHeader } from "../../../../components/ui/PageHeader";
import DetailPageLayout from "../../../../layout/DetailPageLayout";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { formatPercent } from "../../shared/execution/audit-execution.format.ts";
import { canRemindAudit } from "../utils/dealer-cycle.logic.ts";
import { useSendReminders, useTrackerSummary } from "../hooks/useDealerCycle";
import AuditCalendar from "../components/AuditCalendar";
import DonutChart, {
	type DonutSlice,
} from "../../shared/components/DonutChart";
import {
	adminDashboardContent as content,
	formatDashboardText as format,
} from "../content/admin-dashboard.content.ts";
import {
	buildScoreBands,
	countUnscoredAudits,
	getDaysUntilDue,
	getDueUrgency,
	getNeedsAction,
	getPanelAudits,
	getReviewerLoad,
	getUpcomingAudits,
	searchAudits,
	SCORE_BAND_HEX,
	sortAudits,
	UNSCORED_HEX,
	type DashboardPanel,
	type PanelSort,
	type ReviewerLoad,
} from "../utils/admin-dashboard.logic.ts";
import { Badge } from "../../../../components/common/Badge";
import {
	getAuditStatusBadgeVariant,
	getAuditStatusLabel,
} from "../utils/dealer-audit.status.ts";
import { ReassignReviewerDialog } from "../components/AuditWorkflowDialogs";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import {
	isReportAvailableStatus,
	isTerminalAuditStatus,
} from "../utils/dealer-audit.status.ts";
import SimpleViewTable, {
	type SimpleTableColumn,
} from "../../../../components/ui/tables/SimpleViewTable";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import { useReassignReviewer } from "../hooks/useDealerAuditMutations";
import { useAdminDashboardAudits } from "../hooks/useAdminDashboardAudits";
import { useDealerAuditSession } from "../hooks/useDealerAuditAccess";
import { AuditDueLabel } from "../components/AuditStatusBadge";

/** Rows visible before the list scrolls. */
const NEEDS_ACTION_VISIBLE = 4;
const PANEL_PREVIEW_ROWS = 10;
const DASH = content.common.dash;
/** Right column width from 1024px up. Narrower than the layout default. */
const SIDE_WIDTH = "20rem";

const NAME_BUTTON =
	"min-w-0 max-w-full break-words text-left font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** A light mix of a colour into the card surface. */
const tint = (color: string, percent: number): string =>
	`color-mix(in srgb, ${color} ${percent}%, var(--color-bg-surface))`;

/** Red for overdue or due today, amber for due in 1–2 days, grey otherwise. */
const URGENCY_HEX = {
	danger: "#dc2626",
	warning: "#f59e0b",
	neutral: "#94a3b8",
} as const;

type RowTone = keyof typeof URGENCY_HEX;

const getRowTone = (audit: DealerAuditListItem, now: Date): RowTone => {
	const urgency = getDueUrgency(audit, now);
	if (urgency === "overdue" || getDaysUntilDue(audit.dueAt, now) === 0) {
		return "danger";
	}
	return urgency === "soon" ? "warning" : "neutral";
};

/** Coloured left bar. Overdue and due-today rows also get a light red wash. */
const needsRowStyle = (tone: RowTone): CSSProperties => {
	const color = URGENCY_HEX[tone];
	return {
		borderLeft: `4px solid ${color}`,
		borderRadius: "0 8px 8px 0",
		...(tone === "danger" ? { backgroundColor: tint(color, 6) } : {}),
	};
};

const PANEL_ICON: Record<DashboardPanel, LucideIcon> = {
	upcoming: CalendarClock,
	pending: Hourglass,
	completed: CheckCircle2,
	overdue: AlertTriangle,
};

const SORT_OPTIONS: { value: PanelSort; label: string }[] = [
	{ value: "due", label: content.listTools.sort.due },
	{ value: "dealer", label: content.listTools.sort.dealer },
	{ value: "reviewer", label: content.listTools.sort.reviewer },
];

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

function ReviewerWorkloadList({ load }: { load: ReviewerLoad }) {
	const busiest = load.reviewers[0]?.open ?? 0;

	return (
		<>
			{load.unassigned > 0 ? (
				<p className="mb-3 flex items-center justify-between gap-2 rounded-md bg-danger-bg px-3 py-2 text-sm text-danger-text">
					<span>{content.reviewerWorkload.unassigned}</span>
					<span className="font-semibold tabular-nums">{load.unassigned}</span>
				</p>
			) : null}

			<ul className="flex flex-col gap-3">
				{load.reviewers.map((reviewer) => {
					const width = busiest > 0 ? (reviewer.open / busiest) * 100 : 0;
					return (
						<li key={reviewer.id} className="flex flex-col gap-1.5">
							<div className="flex items-baseline justify-between gap-2">
								<span className="min-w-0 truncate text-sm font-semibold text-fg">
									{reviewer.name}
								</span>
								<span className="text-sm tabular-nums text-fg-secondary">
									{reviewer.open}
								</span>
							</div>
							<div
								aria-hidden="true"
								className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-bg-muted)]"
							>
								<div
									className="h-full rounded-full bg-[var(--color-brand)]"
									style={{ width: `${width}%` }}
								/>
							</div>
							<p className="text-xs text-fg-secondary">
								{format(content.reviewerWorkload.detail, {
									inReview: reviewer.inReview,
									overdue: reviewer.overdue,
								})}
							</p>
						</li>
					);
				})}
			</ul>
		</>
	);
}

export default function AdminAuditDashboard() {
	const navigate = useNavigate();
	const { permissions } = useDealerAuditSession();
	const summary = useTrackerSummary({
		periodType: null,
		year: null,
		quarter: null,
	});
	const audits = useAdminDashboardAudits();
	const reminders = useSendReminders();
	const reassign = useReassignReviewer();

	const [panel, setPanel] = useState<DashboardPanel>("upcoming");
	const [query, setQuery] = useState("");
	const [sort, setSort] = useState<PanelSort>("due");
	const [reassignTarget, setReassignTarget] =
		useState<DealerAuditListItem | null>(null);
	const [actionError, setActionError] = useState<string | null>(null);

	const s = summary.data;
	const listReady = !audits.isLoading && !audits.isError;
	const canManage = permissions.canAssignAudit;
	const canReassign = permissions.canReassignReviewer;

	// Derived from the list. Recomputed only when the list changes.
	const {
		now,
		upcoming,
		needsAction,
		scoreBands,
		reviewerLoad,
		unscoredCount,
	} = useMemo(() => {
		const current = new Date();
		return {
			now: current,
			upcoming: getUpcomingAudits(audits.items, current),
			needsAction: getNeedsAction(audits.items, current),
			scoreBands: buildScoreBands(audits.items),
			reviewerLoad: getReviewerLoad(audits.items, current),
			unscoredCount: countUnscoredAudits(audits.items),
		};
	}, [audits.items]);

	const panelAudits = useMemo(
		() => getPanelAudits(audits.items, panel, now),
		[audits.items, panel, now],
	);

	const visibleAudits = useMemo(
		() => sortAudits(searchAudits(panelAudits, query), sort),
		[panelAudits, query, sort],
	);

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

	/** One primary button plus a menu with every row action the user may take. */
	const renderRowActions = (audit: DealerAuditListItem) => {
		const canRemind = canManage && canRemindAudit(audit);

		return (
			<div className="flex items-center justify-end gap-1.5">
				{/* <Button
					type="button"
					text={primaryActionText(primary)}
					Icon={PrimaryIcon}
					appearance="standard"
					variant="outline"
					size="sm"
					onClick={() => runPrimary(audit, primary)}
				/> */}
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
								navigate(DEALER_AUDIT_ROUTES.audits.report(audit.id)),
						},
					]}
					ariaLabel={format(content.rowActions.more, {
						dealer: audit.dealerName,
					})}
				/>
			</div>
		);
	};
	/** Columns for the panel table, rendered by SimpleViewTable. */
	const panelColumns: SimpleTableColumn<DealerAuditListItem>[] = [
		{
			key: "dealer",
			header: content.upcoming.columns.dealer,
			widthUnits: 2,
			render: (audit) => (
				<>
					<button
						type="button"
						className={NAME_BUTTON}
						onClick={() => openAudit(audit)}
					>
						{audit.dealerName}
					</button>
					{audit.location ? (
						<p className="flex min-w-0 items-center gap-1 text-xs text-fg-muted">
							<MapPin className="size-3 shrink-0" aria-hidden="true" />
							<span className="truncate" title={audit.location}>
								{audit.location}
							</span>
						</p>
					) : audit.dealerCode ? (
						<p className="truncate text-xs text-fg-muted">{audit.dealerCode}</p>
					) : null}
				</>
			),
		},
		{
			key: "period",
			header: content.upcoming.columns.period,
			widthUnits: 2,
			render: (audit) => formatPeriodLabel(audit.period),
		},
		{
			key: "status",
			header: content.upcoming.columns.status,
			widthUnits: 2,
			render: (audit) => (
				<Badge
					text={getAuditStatusLabel(audit.status)}
					variant={getAuditStatusBadgeVariant(audit.status)}
					withIcon
				/>
			),
		},
		{
			key: "reviewer",
			header: content.upcoming.columns.reviewer,
			widthUnits: 2,
			render: (audit) =>
				audit.assignedReviewer?.name ?? content.upcoming.noReviewer,
		},
		{
			key: "due",
			header: content.upcoming.columns.due,
			widthUnits: 2,
			render: (audit) => {
				return (
					<>
						<div className="mt-0.5">
							<AuditDueLabel status={audit.status} dueAt={audit.dueAt} />
						</div>
					</>
				);
			},
		},
		{
			key: "action",
			header: content.listTools.actionColumn,
			align: "right",
			widthUnits: 1,
			render: (audit) => renderRowActions(audit),
		},
	];
	const pendingCount = s
		? s.awaitingReview + s.clarification + s.awaitingApproval
		: null;

	const scoredCount = scoreBands.reduce((sum, band) => sum + band.count, 0);
	const totalAudits = audits.items.length;
	// Every band plus a grey "not scored yet" arc, so the ring covers all audits.
	const scoreSlices: DonutSlice[] = [
		...scoreBands.map((band) => ({
			key: band.key,
			label: content.scoreDistribution.labels[band.key],
			value: band.count,
			color: SCORE_BAND_HEX[band.key],
		})),
		{
			key: "unscored",
			label: content.scoreDistribution.unscored,
			value: unscoredCount,
			color: UNSCORED_HEX,
		},
	];

	const averageScore = s?.averageScorePercent ?? null;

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
				// subtitleText={content.header.subtitle}
				headerChildren={
					permissions.canCreateAudit ? (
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
					) : null
				}
			/>
			<DetailPageLayout className="mt-2">
				<DetailPageLayout.Body>
					<DetailPageLayout.Main className="flex flex-col gap-4">
						{summary.isError ? (
							<Alert
								variant="error"
								type="banner"
								title={content.common.summaryError}
								primaryAction={{
									label: content.common.retry,
									onClick: () => void summary.refetch(),
								}}
							/>
						) : null}

						<MetricGrid variant="soft" aria-label={content.header.title}>
							<MetricCard
								label={content.kpi.upcoming.label}
								value={listReady ? String(upcoming.length) : undefined}
								state={listReady ? undefined : "loading"}
								description={content.kpi.upcoming.hint}
								tone="info"
								Icon={CalendarClock}
								selected={panel === "upcoming"}
								onClick={() => setPanel("upcoming")}
							/>
							<MetricCard
								label={content.kpi.pending.label}
								value={pendingCount === null ? undefined : String(pendingCount)}
								state={pendingCount === null ? "loading" : undefined}
								description={content.kpi.pending.hint}
								tone="pending"
								Icon={Hourglass}
								selected={panel === "pending"}
								onClick={() => setPanel("pending")}
							/>
							<MetricCard
								label={content.kpi.completed.label}
								value={s ? String(s.closed) : undefined}
								state={s ? undefined : "loading"}
								description={format(content.kpi.completed.hint, {
									total: s ? s.total : DASH,
								})}
								tone="success"
								Icon={CheckCircle2}
								selected={panel === "completed"}
								onClick={() => setPanel("completed")}
							/>
							<MetricCard
								label={content.kpi.overdue.label}
								value={s ? String(s.overdue) : undefined}
								state={s ? undefined : "loading"}
								description={content.kpi.overdue.hint}
								tone={(s?.overdue ?? 0) > 0 ? "danger" : "default"}
								Icon={AlertTriangle}
								selected={panel === "overdue"}
								onClick={() => setPanel("overdue")}
							/>
						</MetricGrid>

						<Card
							variant="outlined"
							padding="default"
							title={
								<span className="flex items-center gap-2">
									{content.panels[panel].title}
									{visibleAudits.length > PANEL_PREVIEW_ROWS ? (
										<p className="text-xs text-fg-secondary font-normal">
											[
											{format(content.needsAction.showing, {
												shown: PANEL_PREVIEW_ROWS,
												total: visibleAudits.length,
											})}
											]
										</p>
									) : null}
								</span>
							}
							actions={
								<div className="flex items-center gap-2">
									{canManage ? (
										<Button
											type="button"
											text={content.listTools.seeAll}
											Icon={ArrowRight}
											iconPosition="right"
											appearance="standard"
											variant="outline"
											size="sm"
											onClick={() => navigate(DEALER_AUDIT_ROUTES.tracker)}
										/>
									) : null}
									{/* {listReady ? (
										<span className="text-sm tabular-nums text-fg-secondary">
											{visibleAudits.length}
										</span>
									) : null} */}
								</div>
							}
						>
							<div className="flex flex-col gap-3">
								<div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
									<SearchInput
										value={query}
										onChange={setQuery}
										placeholder={content.listTools.searchPlaceholder}
									/>
									<SelectInput
										name="sort"
										aria-label={content.listTools.sortLabel}
										options={SORT_OPTIONS}
										value={SORT_OPTIONS.find((o) => o.value === sort) ?? null}
										onChange={(option) =>
											setSort((option?.value as PanelSort | undefined) ?? "due")
										}
									/>
								</div>

								{actionError ? (
									<Alert variant="error" title={actionError} />
								) : null}

								{audits.isError ? (
									<ListError
										message={audits.errorMessage}
										onRetry={() => void audits.refetch()}
									/>
								) : audits.isLoading ? (
									<p
										role="status"
										className="py-6 text-center text-sm text-fg-secondary"
									>
										{content.common.loading}
									</p>
								) : visibleAudits.length === 0 ? (
									<CardEmpty
										Icon={PANEL_ICON[panel]}
										align="center"
										title={
											panelAudits.length === 0
												? content.panels[panel].empty
												: content.listTools.noMatch
										}
									/>
								) : (
									<SimpleViewTable
										data={visibleAudits.slice(0, PANEL_PREVIEW_ROWS)}
										columns={panelColumns}
										getRowId={(audit) => audit.id}
										ariaLabel={content.panels[panel].title}
										maxHeight="250px"
									/>
								)}

								{visibleAudits.length > PANEL_PREVIEW_ROWS ? (
									<p className="text-xs text-fg-secondary">
										{format(content.needsAction.showing, {
											shown: PANEL_PREVIEW_ROWS,
											total: visibleAudits.length,
										})}
									</p>
								) : null}
							</div>
						</Card>

						<div className="grid gap-4 md:grid-cols-2 md:items-start">
							<Card
								variant="outlined"
								padding="default"
								title={content.needsAction.title}
								actions={
									listReady ? (
										<span className="text-sm tabular-nums text-fg-secondary">
											{needsAction.length}
										</span>
									) : null
								}
							>
								{audits.isError ? (
									<ListError
										message={audits.errorMessage}
										onRetry={() => void audits.refetch()}
									/>
								) : audits.isLoading ? (
									<p
										role="status"
										className="py-6 text-center text-sm text-fg-secondary"
									>
										{content.common.loading}
									</p>
								) : needsAction.length === 0 ? (
									<CardEmpty
										Icon={CheckCircle2}
										iconColor="var(--feedback-success-fg)"
										align="center"
										title={content.needsAction.empty}
										description={content.needsAction.emptyHelp}
									/>
								) : (
									<>
										<ul
											className={`flex flex-col gap-2 ${
												needsAction.length > NEEDS_ACTION_VISIBLE
													? "max-h-[22rem] overflow-y-auto pr-1"
													: ""
											}`}
											tabIndex={
												needsAction.length > NEEDS_ACTION_VISIBLE
													? 0
													: undefined
											}
											aria-label={content.needsAction.title}
										>
											{needsAction.map((audit) => {
												const tone = getRowTone(audit, now);
												return (
													<li
														key={audit.id}
														className="flex items-start justify-between gap-3 rounded-md border border-line bg-surface p-3"
														style={needsRowStyle(tone)}
													>
														<div className="flex min-w-0 flex-1 flex-col gap-1.5">
															<div className="flex items-start justify-between gap-2">
																<button
																	type="button"
																	className={NAME_BUTTON}
																	onClick={() => openAudit(audit)}
																>
																	{audit.dealerName}
																</button>
																{/* <AuditStatusBadge status={audit.status} /> */}
															</div>

															<AuditDueLabel
																status={audit.status}
																dueAt={audit.dueAt}
															/>
														</div>
														{renderRowActions(audit)}
													</li>
												);
											})}
										</ul>
									</>
								)}
							</Card>

							<Card
								variant="outlined"
								padding="default"
								title={content.reviewerWorkload.title}
								actions={
									listReady ? (
										<span className="text-sm tabular-nums text-fg-secondary">
											{reviewerLoad.reviewers.length}
										</span>
									) : null
								}
							>
								{audits.isError ? (
									<ListError
										message={audits.errorMessage}
										onRetry={() => void audits.refetch()}
									/>
								) : audits.isLoading ? (
									<p
										role="status"
										className="py-6 text-center text-sm text-fg-secondary"
									>
										{content.common.loading}
									</p>
								) : reviewerLoad.reviewers.length === 0 &&
								  reviewerLoad.unassigned === 0 ? (
									<CardEmpty
										Icon={Users}
										align="center"
										title={content.reviewerWorkload.empty}
									/>
								) : (
									<ReviewerWorkloadList load={reviewerLoad} />
								)}
							</Card>
						</div>
					</DetailPageLayout.Main>

					<DetailPageLayout.Side
						label={content.header.title}
						width={SIDE_WIDTH}
						sticky={false}
						className="flex flex-col gap-4"
					>
						<div className="hidden lg:block">
							<Card variant="outlined" padding="default" className="mb-2">
								<AuditCalendar
									audits={audits.items}
									loading={audits.isLoading}
									errorMessage={audits.errorMessage}
									onRetry={() => void audits.refetch()}
									onOpenAudit={openAudit}
								/>
							</Card>

							<Card
								variant="outlined"
								padding="default"
								title={content.scoreDistribution.title}
								actions={
									<span className="text-sm tabular-nums text-fg-secondary">
										{averageScore === null
											? DASH
											: format(content.scoreDistribution.average, {
													score: formatPercent(averageScore),
												})}
									</span>
								}
							>
								<DonutChart
									slices={scoreSlices}
									centerValue={
										listReady ? `${scoredCount} of ${totalAudits}` : DASH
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
						</div>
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
