// modules/audit/dealerAudit/pages/AdminAuditDashboard.tsx
//
// Admin / audit-manager landing page. Two lenses on the same audit list:
// "By reviewer" shows each reviewer's open audits by stage, and "By dealer"
// groups dealerships by zone and then office type. Pick a row to list its audits
// below. Zone, focus and search filters narrow both lenses. Counts and lists are
// computed in the browser from the audit list.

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
	Users,
	Printer,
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
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import { PageHeader } from "../../../../components/ui/PageHeader";
import DetailPageLayout from "../../../../layout/DetailPageLayout";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { formatPercent } from "../../shared/execution/audit-execution.format.ts";
import {
	canRemindAudit,
	computeTrackerSummary,
} from "../utils/dealer-cycle.logic.ts";
import { useSendReminders } from "../hooks/useDealerCycle";
import AuditCalendar from "../components/AuditCalendar";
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
	countUnscoredAudits,
	getDaysUntilDue,
	getDueUrgency,
	getNeedsAction,
	SCORE_BAND_HEX,
	UNSCORED_HEX,
} from "../utils/admin-dashboard.logic.ts";
import {
	ALL_ZONES,
	NO_ZONE,
	type AuditFocus,
	filterLoadAudits,
	flattenDealerRows,
	getDealerLoadZones,
	getLoadSummary,
	getReviewerLoadRows,
	getZoneNames,
	hasUnzonedAudits,
} from "../utils/dashboard-load.logic.ts";
import { ReassignReviewerDialog } from "../components/AuditWorkflowDialogs";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import {
	isReportAvailableStatus,
	isTerminalAuditStatus,
} from "../utils/dealer-audit.status.ts";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import { useReassignReviewer } from "../hooks/useDealerAuditMutations";
import { useAdminDashboardAudits } from "../hooks/useAdminDashboardAudits";
import { useDealerAuditSession } from "../hooks/useDealerAuditAccess";
import { AuditDueLabel } from "../components/AuditStatusBadge";
import {
	AuditLoadTable,
	AuditStageCell,
	DealerLoadGroups,
	ReviewerLoadTable,
} from "../components/AuditLoadTables";

/** Needs-action rows visible before the list scrolls. */
const NEEDS_ACTION_VISIBLE = 4;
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

type LensKey = "reviewer" | "dealer";

/** Order of the "Show" filter. Each entry is an AuditFocus. */
const FOCUS_ORDER: readonly AuditFocus[] = [
	"ALL",
	"PAST_DUE",
	"DUE_SOON",
	"NOT_STARTED",
	"DEALER_FILLING",
	"AWAITING_REVIEW",
	"IN_REVIEW",
	"DEALER_CLARIFICATION",
	"AWAITING_APPROVAL",
	"CLOSED",
];

const FOCUS_OPTIONS: { value: AuditFocus; label: string }[] = FOCUS_ORDER.map(
	(value) => ({ value, label: load.filters.focusOptions[value] }),
);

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

	const [lens, setLens] = useState<LensKey>("reviewer");
	const [query, setQuery] = useState("");
	const [zone, setZone] = useState<string>(ALL_ZONES);
	const [focus, setFocus] = useState<AuditFocus>("ALL");
	const [selectedKey, setSelectedKey] = useState<string | null>(null);
	const [reassignTarget, setReassignTarget] =
		useState<DealerAuditListItem | null>(null);
	const [actionError, setActionError] = useState<string | null>(null);

	const listReady = !audits.isLoading && !audits.isError;
	const canManage = permissions.canAssignAudit;
	const canReassign = permissions.canReassignReviewer;

	// Derived from the list. Recomputed when the list or a filter changes.
	const derived = useMemo(() => {
		const now = new Date();
		const filtered = filterLoadAudits(
			audits.items,
			{ query, zone, focus },
			now,
		);
		const reviewerRows = getReviewerLoadRows(filtered, now);
		const dealerZones = getDealerLoadZones(filtered, now);
		return {
			now,
			filteredCount: filtered.length,
			reviewerRows,
			dealerZones,
			dealerRows: flattenDealerRows(dealerZones),
			summary: getLoadSummary(audits.items, now),
			needsAction: getNeedsAction(audits.items, now),
			scoreBands: buildScoreBands(audits.items),
			unscoredCount: countUnscoredAudits(audits.items),
			average: computeTrackerSummary(audits.items, now).averageScorePercent,
			zoneNames: getZoneNames(audits.items),
			hasUnzoned: hasUnzonedAudits(audits.items),
		};
	}, [audits.items, query, zone, focus]);

	// The row whose audits show below. Falls back to the first row when the
	// picked one is filtered out, so the detail never sits empty by accident.
	const rowKeys =
		lens === "reviewer"
			? derived.reviewerRows.map((row) => row.key)
			: derived.dealerRows.map((row) => row.key);
	const activeKey =
		selectedKey !== null && rowKeys.includes(selectedKey)
			? selectedKey
			: (rowKeys[0] ?? null);

	const selectedReviewer =
		lens === "reviewer"
			? (derived.reviewerRows.find((row) => row.key === activeKey) ?? null)
			: null;
	const selectedDealer =
		lens === "dealer"
			? (derived.dealerRows.find((row) => row.key === activeKey) ?? null)
			: null;
	const detailAudits: DealerAuditListItem[] =
		selectedReviewer?.audits ?? selectedDealer?.audits ?? [];
	const detailTitle = selectedReviewer
		? format(load.detail.reviewerTitle, {
				name: selectedReviewer.reviewerName ?? load.reviewer.unassigned,
				count: selectedReviewer.open,
			})
		: selectedDealer
			? format(load.detail.dealerTitle, {
					dealer: selectedDealer.dealerName,
					count: selectedDealer.audits.length,
				})
			: load.detail.pickHint;

	const changeLens = (next: LensKey): void => {
		setLens(next);
		setSelectedKey(null);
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

	const zoneOptions = [
		{ value: ALL_ZONES, label: load.filters.zoneAll },
		...derived.zoneNames.map((name) => ({ value: name, label: name })),
		...(derived.hasUnzoned
			? [{ value: NO_ZONE, label: load.filters.zoneNone }]
			: []),
	];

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
						<div className="no-print flex justify-end">
							<Button
								type="button"
								text={load.report.saveAsPdf}
								Icon={Printer}
								appearance="standard"
								variant="outline"
								onClick={() => window.print()}
							/>
						</div>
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
								selected={focus === "PAST_DUE"}
								onClick={() =>
									setFocus((current) =>
										current === "PAST_DUE" ? "ALL" : "PAST_DUE",
									)
								}
							/>
						</MetricGrid>

						<Card variant="outlined" padding="default">
							<div className="flex flex-col gap-3">
								<FilterTabs<LensKey>
									ariaLabel={load.lens.ariaLabel}
									className="w-full"
									value={lens}
									onChange={changeLens}
									items={[
										{
											value: "reviewer",
											label: load.lens.reviewer,
											count: listReady
												? derived.reviewerRows.length
												: undefined,
											badgeVariant: lens === "reviewer" ? "brand" : "neutral",
										},
										{
											value: "dealer",
											label: load.lens.dealer,
											count: listReady ? derived.dealerRows.length : undefined,
											badgeVariant: lens === "dealer" ? "brand" : "neutral",
										},
									]}
								/>

								<div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_12rem_16rem]">
									<SearchInput
										value={query}
										onChange={setQuery}
										placeholder={load.filters.searchPlaceholder}
									/>
									<SelectInput
										name="zone"
										aria-label={load.filters.zoneLabel}
										options={zoneOptions}
										value={zoneOptions.find((o) => o.value === zone) ?? null}
										onChange={(option) => setZone(option?.value ?? ALL_ZONES)}
									/>
									<SelectInput
										name="focus"
										aria-label={load.filters.focusLabel}
										options={FOCUS_OPTIONS}
										value={FOCUS_OPTIONS.find((o) => o.value === focus) ?? null}
										onChange={(option) =>
											setFocus(
												(option?.value as AuditFocus | undefined) ?? "ALL",
											)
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
								) : derived.filteredCount === 0 ? (
									<CardEmpty
										Icon={Users}
										align="center"
										title={
											audits.items.length === 0
												? load.empty
												: load.filters.noMatch
										}
									/>
								) : lens === "reviewer" ? (
									<ReviewerLoadTable
										loading={audits.isLoading}
										rows={derived.reviewerRows}
										selectedKey={activeKey}
										onSelect={setSelectedKey}
										ariaLabel={load.reviewer.title}
									/>
								) : (
									<DealerLoadGroups
										loading={audits.isLoading}
										zones={derived.dealerZones}
										selectedKey={activeKey}
										onSelect={setSelectedKey}
										ariaLabel={load.dealer.title}
									/>
								)}
							</div>
						</Card>

						<Card variant="outlined" padding="default" title={detailTitle}>
							{activeKey === null || detailAudits.length === 0 ? (
								<CardEmpty
									Icon={Eye}
									align="center"
									title={
										activeKey === null
											? load.detail.pickHint
											: load.filters.noMatch
									}
								/>
							) : (
								<AuditLoadTable
									loading={audits.isLoading}
									audits={detailAudits}
									ariaLabel={detailTitle}
									onOpen={openAudit}
									renderActions={renderRowActions}
								/>
							)}
						</Card>

						<Card
							variant="outlined"
							padding="default"
							title={content.needsAction.title}
							actions={
								listReady ? (
									<span className="text-sm tabular-nums text-fg-secondary">
										{derived.needsAction.length}
									</span>
								) : null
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
								<ul
									className={`flex flex-col gap-2 ${
										derived.needsAction.length > NEEDS_ACTION_VISIBLE
											? "max-h-[22rem] overflow-y-auto pr-1"
											: ""
									}`}
									tabIndex={
										derived.needsAction.length > NEEDS_ACTION_VISIBLE
											? 0
											: undefined
									}
									aria-label={content.needsAction.title}
								>
									{derived.needsAction.map((audit) => (
										<li
											key={audit.id}
											className="flex items-start justify-between gap-3 rounded-md border border-line bg-surface p-3"
											style={needsRowStyle(getRowTone(audit, derived.now))}
										>
											<div className="flex min-w-0 flex-1 flex-col gap-1.5">
												<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
													<button
														type="button"
														className={NAME_BUTTON}
														onClick={() => openAudit(audit)}
													>
														{audit.dealerName}
													</button>
													<AuditStageCell status={audit.status} />
												</div>
												<AuditDueLabel
													status={audit.status}
													dueAt={audit.dueAt}
												/>
											</div>
											{renderRowActions(audit)}
										</li>
									))}
								</ul>
							)}
						</Card>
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
