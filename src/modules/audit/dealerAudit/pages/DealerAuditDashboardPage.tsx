// modules/audit/dealerAudit/pages/DealerAuditDashboardPage.tsx
//
// One dashboard per role. The server scopes every query to what the user may
// see. Dealer: next step, scores, trend. Reviewer: workload, most urgent first.
// Admin and oversight roles: four summary cards, then every audit in tabs.

import { Eye } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Card from "../../../../components/common/Card";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { formatPercent } from "../../shared/execution/audit-execution.format";
import AuditStatusBadge from "../components/AuditStatusBadge";
import AuditList from "../cycle/components/AuditList";
import {
	PageEmpty,
	PageError,
	PageLoading,
} from "../cycle/components/AuditPageStates";
import { dealerCycleContent as content } from "../cycle/dealer-cycle.content";
import {
	computeTrackerSummary,
	getDealerPrimaryAction,
	isAuditOverdue,
	sortAuditsForDealer,
	type DealerPrimaryActionKey,
} from "../cycle/dealer-cycle.logic";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes";
import { computeSlaState } from "../dealer-audit.sla";
import type { DealerAuditListItem } from "../dealer-audit.types";
import { useDealerAuditSession } from "../hooks/useDealerAuditAccess";
import { useAllDealerAudits } from "../hooks/useDealerAudits";
import AdminAuditDashboard from "./AdminAuditDashboard";

const COMPLETED: readonly string[] = [
	"APPROVED",
	"IMPROVEMENT_REQUIRED",
	"CLOSED",
];
const TO_REVIEW: readonly string[] = ["SUBMITTED", "RESUBMITTED"];
const WITH_DEALER: readonly string[] = [
	"CLARIFICATION_REQUIRED",
	"RECTIFICATION_IN_PROGRESS",
];
const ACTIVE_REVIEW: readonly string[] = [...TO_REVIEW, "UNDER_REVIEW"];
const LINK_BUTTON =
	"inline-flex min-h-11 w-full items-center justify-center rounded-md border border-line-strong bg-surface px-4 text-sm font-semibold text-fg-label hover:border-accent hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:w-auto";

const getDealerRoute = (key: DealerPrimaryActionKey, id: string): string => {
	switch (key) {
		case "submit":
			return DEALER_AUDIT_ROUTES.audits.submit(id);
		case "viewStatus":
			return DEALER_AUDIT_ROUTES.audits.status(id);
		case "viewReport":
			return DEALER_AUDIT_ROUTES.audits.report(id);
		default:
			return DEALER_AUDIT_ROUTES.execution.checklist(id);
	}
};

const percentOf = (audit: DealerAuditListItem): number | null =>
	audit.finalScore !== null && audit.maxScore > 0
		? Math.round((audit.finalScore / audit.maxScore) * 1000) / 10
		: null;

const dueTime = (audit: DealerAuditListItem): number =>
	audit.dueAt ? new Date(audit.dueAt).getTime() : Number.MAX_SAFE_INTEGER;

const periodKey = (audit: DealerAuditListItem): number =>
	audit.period.year * 10 + (audit.period.quarter ?? 0);

const periodName = (audit: DealerAuditListItem): string =>
	audit.period.quarter
		? `Q${audit.period.quarter} ${audit.period.year}`
		: String(audit.period.year);

const sortByDeadline = (audits: DealerAuditListItem[]): DealerAuditListItem[] =>
	[...audits].sort((a, b) => dueTime(a) - dueTime(b));

function Tiles({
	tiles,
}: {
	tiles: readonly { id: string; label: string; value: string }[];
}) {
	return (
		<ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
			{tiles.map((tile) => (
				<li
					key={tile.id}
					className="rounded-lg border border-line bg-surface p-3"
				>
					<p className="break-words text-xs text-fg-secondary">{tile.label}</p>
					<p className="mt-1 text-2xl font-bold tabular-nums">{tile.value}</p>
				</li>
			))}
		</ul>
	);
}

function AuditRows({
	audits,
	action,
}: {
	audits: readonly DealerAuditListItem[];
	action: (audit: DealerAuditListItem) => { label: string; to: string };
}) {
	return (
		<ul className="divide-y divide-line">
			{audits.map((audit) => {
				const next = action(audit);
				return (
					<li
						key={audit.id}
						className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
					>
						<div className="min-w-0">
							<p className="break-words font-medium text-fg">
								{audit.dealerName}
							</p>
							<p className="text-xs text-fg-secondary">
								{[
									periodName(audit),
									audit.location,
									audit.dueAt
										? `Due ${new Date(audit.dueAt).toLocaleDateString("en-GB")}`
										: null,
								]
									.filter(Boolean)
									.join(" · ")}
							</p>
						</div>
						<div className="flex flex-wrap items-center gap-2">
							<AuditStatusBadge status={audit.status} />
							<Link to={next.to} className={LINK_BUTTON}>
								{next.label}
							</Link>
						</div>
					</li>
				);
			})}
		</ul>
	);
}

function DealerDashboard() {
	const audits = useAllDealerAudits();
	const sorted = useMemo(
		() => sortAuditsForDealer(audits.items),
		[audits.items],
	);
	const scored = useMemo(
		() =>
			audits.items
				.filter((audit) => percentOf(audit) !== null)
				.sort((a, b) => periodKey(a) - periodKey(b)),
		[audits.items],
	);

	if (audits.isLoading) return <PageLoading />;
	if (audits.isError) {
		return (
			<PageError
				message={audits.errorMessage}
				onRetry={() => void audits.refetch()}
			/>
		);
	}

	const open = sorted.filter((audit) => {
		const key = getDealerPrimaryAction(audit);
		return key !== "viewReport" && key !== "viewStatus";
	});
	const latest = scored.length ? percentOf(scored[scored.length - 1]) : null;
	const previous =
		scored.length > 1 ? percentOf(scored[scored.length - 2]) : null;
	const change =
		latest !== null && previous !== null
			? Math.round((latest - previous) * 10) / 10
			: null;
	const pendingItems = open.reduce(
		(sum, audit) => sum + Math.max(0, audit.totalItems - audit.completedItems),
		0,
	);
	const clarifications = open.reduce(
		(sum, audit) => sum + audit.openClarificationCount,
		0,
	);

	return (
		<>
			<Card variant="outlined" title="Do this next" padding="default">
				{open.length ? (
					<AuditRows
						audits={open.slice(0, 3)}
						action={(audit) => {
							const key = getDealerPrimaryAction(audit);
							return {
								label: content.myAudits.primary[key],
								to: getDealerRoute(key, audit.id),
							};
						}}
					/>
				) : (
					<p className="text-sm text-fg-secondary">
						Nothing is waiting on you.
					</p>
				)}
			</Card>

			<Tiles
				tiles={[
					{
						id: "latest",
						label: "Latest score",
						value: latest === null ? "—" : formatPercent(latest),
					},
					{
						id: "change",
						label: "Change from previous",
						value:
							change === null ? "—" : `${change > 0 ? "+" : ""}${change} pts`,
					},
					{
						id: "pending",
						label: "Items pending",
						value: String(pendingItems),
					},
					{
						id: "clarify",
						label: "Clarifications",
						value: String(clarifications),
					},
				]}
			/>

			{scored.length ? (
				<Card variant="outlined" title="Score trend" padding="default">
					<ul className="space-y-2">
						{scored.slice(-6).map((audit) => (
							<li key={audit.id} className="flex items-center gap-3 text-sm">
								<span className="w-20 shrink-0 text-fg-secondary">
									{periodName(audit)}
								</span>
								<span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
									<span
										className="block h-full bg-accent"
										style={{ width: `${percentOf(audit) ?? 0}%` }}
									/>
								</span>
								<span className="w-14 shrink-0 text-right tabular-nums">
									{formatPercent(percentOf(audit) ?? 0)}
								</span>
							</li>
						))}
					</ul>
				</Card>
			) : null}
		</>
	);
}

function ReviewerDashboard() {
	const audits = useAllDealerAudits();

	if (audits.isLoading) return <PageLoading />;
	if (audits.isError) {
		return (
			<PageError
				message={audits.errorMessage}
				onRetry={() => void audits.refetch()}
			/>
		);
	}
	if (!audits.items.length) {
		return (
			<PageEmpty
				title="No audits assigned"
				help="New submissions appear here."
			/>
		);
	}

	const count = (statuses: readonly string[]) =>
		String(audits.items.filter((a) => statuses.includes(a.status)).length);
	const urgent = audits.items
		.filter((audit) => ACTIVE_REVIEW.includes(audit.status))
		.sort((a, b) => dueTime(a) - dueTime(b));
	const recent = audits.items
		.filter((a) => !ACTIVE_REVIEW.includes(a.status) && a.finalScore !== null)
		.slice(0, 5);

	return (
		<>
			<Tiles
				tiles={[
					{ id: "toReview", label: "To review", value: count(TO_REVIEW) },
					{
						id: "inReview",
						label: "In review",
						value: count(["UNDER_REVIEW"]),
					},
					{ id: "dealer", label: "With dealer", value: count(WITH_DEALER) },
					{
						id: "approval",
						label: "Sent for approval",
						value: count(["PENDING_APPROVAL"]),
					},
					{
						id: "overdue",
						label: "Past due date",
						value: String(urgent.filter((a) => dueTime(a) < Date.now()).length),
					},
				]}
			/>
			<Card variant="outlined" title="Do these first" padding="default">
				{urgent.length ? (
					<AuditRows
						audits={urgent.slice(0, 8)}
						action={(audit) => ({
							label:
								audit.status === "UNDER_REVIEW" ? "Continue review" : "Open",
							to:
								audit.status === "UNDER_REVIEW"
									? DEALER_AUDIT_ROUTES.execution.checklist(audit.id)
									: DEALER_AUDIT_ROUTES.audits.detail(audit.id),
						})}
					/>
				) : (
					<p className="text-sm text-fg-secondary">
						Your review queue is clear.
					</p>
				)}
			</Card>
			{recent.length ? (
				<Card variant="outlined" title="Recently completed" padding="default">
					<AuditRows
						audits={recent}
						action={(audit) => ({
							label: "View",
							to: DEALER_AUDIT_ROUTES.audits.detail(audit.id),
						})}
					/>
				</Card>
			) : null}
		</>
	);
}

type OverviewTab =
	| "all"
	| "notStarted"
	| "inProgress"
	| "review"
	| "clarification"
	| "approval"
	| "completed";
/** Deadline filters are summary cards instead of tabs. */
type DeadlineFilter = "overdue" | "dueSoon";
type OverviewFilter = OverviewTab | DeadlineFilter;

const isDueSoon = (audit: DealerAuditListItem): boolean =>
	!isAuditOverdue(audit) &&
	computeSlaState(audit.status, audit.dueAt, new Date()) === "DUE_SOON";

const OVERVIEW_MATCHES: Record<
	OverviewFilter,
	(audit: DealerAuditListItem) => boolean
> = {
	all: () => true,
	notStarted: (a) => a.status === "DRAFT",
	inProgress: (a) => a.status === "IN_PROGRESS",
	review: (a) => ACTIVE_REVIEW.includes(a.status),
	clarification: (a) => WITH_DEALER.includes(a.status),
	approval: (a) => a.status === "PENDING_APPROVAL",
	completed: (a) => COMPLETED.includes(a.status),
	overdue: (a) => isAuditOverdue(a),
	dueSoon: isDueSoon,
};

const OVERVIEW_TABS: readonly { value: OverviewTab; label: string }[] = [
	{ value: "all", label: "All" },
	{ value: "notStarted", label: "Not started" },
	{ value: "inProgress", label: "Dealer working" },
	{ value: "review", label: "With reviewer" },
	{ value: "clarification", label: "Dealer fixes" },
	{ value: "approval", label: "Approval" },
	{ value: "completed", label: "Completed" },
];

const DEADLINE_FILTERS: readonly {
	id: DeadlineFilter;
	label: string;
	tone: "danger" | "warning";
}[] = [
	{ id: "overdue", label: "Overdue", tone: "danger" },
	{ id: "dueSoon", label: "Due soon", tone: "warning" },
];

/** Total, deadline shortcuts and average score. */
function SummaryCards({
	audits,
	loading,
	ready,
	filter,
	onFilter,
}: {
	audits: readonly DealerAuditListItem[];
	loading: boolean;
	ready: boolean;
	filter: OverviewFilter;
	onFilter: (filter: OverviewFilter) => void;
}) {
	const average = computeTrackerSummary(audits).averageScorePercent;
	const state = loading ? "loading" : undefined;

	return (
		<MetricGrid aria-label="Summary" className="max-[539px]:grid-cols-2 mb-4">
			<MetricCard
				label="Total audits"
				value={ready ? audits.length : undefined}
				state={state}
				tone="brand"
				description="All dealers"
			/>

			{DEADLINE_FILTERS.map((entry) => {
				const selected = filter === entry.id;
				return (
					<MetricCard
						key={entry.id}
						label={entry.label}
						value={
							ready
								? audits.filter(OVERVIEW_MATCHES[entry.id]).length
								: undefined
						}
						state={state}
						tone={entry.tone}
						selected={selected}
						onClick={() => onFilter(selected ? "all" : entry.id)}
						description={selected ? "Click to show all" : "Click to filter"}
					/>
				);
			})}

			<MetricCard
				label="Average score"
				value={ready && average !== null ? formatPercent(average) : undefined}
				state={state}
				tone="success"
				progress={
					average === null
						? undefined
						: // A high score is good, so the bar never turns amber or red.
							{ value: average, max: 100, warnAt: Infinity, dangerAt: Infinity }
				}
			/>
		</MetricGrid>
	);
}

/** Admin (and oversight roles): every dealer's audit with its progress. */
function OverviewDashboard() {
	const navigate = useNavigate();
	const audits = useAllDealerAudits();
	const [filter, setFilter] = useState<OverviewFilter>("all");
	const filtered = useMemo(
		() => sortByDeadline(audits.items.filter(OVERVIEW_MATCHES[filter])),
		[audits.items, filter],
	);
	const ready = !audits.isLoading && !audits.isError;

	return (
		<>
			<SummaryCards
				audits={audits.items}
				loading={audits.isLoading}
				ready={ready}
				filter={filter}
				onFilter={setFilter}
			/>

			<Card variant="outlined" padding="none">
				<FilterTabs<OverviewFilter>
					ariaLabel="Filter audits by progress"
					className="w-full"
					value={filter}
					onChange={setFilter}
					items={OVERVIEW_TABS.map((tab) => ({
						...tab,
						count: ready
							? audits.items.filter(OVERVIEW_MATCHES[tab.value]).length
							: undefined,
						badgeVariant: tab.value === filter ? "brand" : "neutral",
					}))}
				/>
				<div className="p-3 sm:p-4">
					<AuditList
						audits={filtered}
						ariaLabel="Dealer audits"
						loading={audits.isLoading}
						errorMessage={audits.errorMessage}
						onRetry={() => void audits.refetch()}
						defaultSort="dueAt"
						showReviewer
						getAction={(audit) => ({
							label: "View",
							Icon: Eye,
							onClick: () =>
								navigate(DEALER_AUDIT_ROUTES.audits.detail(audit.id)),
						})}
						emptyTitle={
							filter === "all" ? "No audits yet" : "No audits in this view"
						}
					/>
				</div>
			</Card>
		</>
	);
}

/**
 * Users who can assign audits (admins, audit managers) get the admin
 * dashboard. Everyone else keeps the role-based view below. Both branches are
 * separate components, so each one's hooks run in a fixed order.
 */
export default function DealerAuditDashboardPage() {
	const { permissions } = useDealerAuditSession();
	return permissions.canAssignAudit ? (
		<AdminAuditDashboard />
	) : (
		<ReportsDashboard />
	);
}

function ReportsDashboard() {
	const { permissions } = useDealerAuditSession();
	const isAdmin = permissions.canCreateAudit || permissions.canManageTemplates;
	const isReviewer = !isAdmin && permissions.canViewReviewQueue;
	const isDealer =
		!isAdmin && permissions.canViewMyAudits && !permissions.canViewAllAudits;

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				headerText="Dealer Audit Dashboard"
				subtitleText={
					isDealer
						? "Your next step and your scores."
						: isReviewer
							? "Your review workload, most urgent first."
							: "Every dealer's audit: what is due, pending and completed."
				}
			/>
			<div className="audit-stack">
				{isDealer ? (
					<DealerDashboard />
				) : isReviewer ? (
					<ReviewerDashboard />
				) : (
					<OverviewDashboard />
				)}
			</div>
		</PageSectionLayout>
	);
}
