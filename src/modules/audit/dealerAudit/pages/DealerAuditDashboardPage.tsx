// modules/audit/dealerAudit/pages/DealerAuditDashboardPage.tsx
//
// Entry point for the dashboard route. Users who can assign audits get the
// admin dashboard. Dealers and reviewers get RoleAuditDashboard. Oversight
// roles that cannot assign audits keep the all-audits overview with tabs.

import { Eye } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import Card from "../../../../components/common/Card";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { formatPercent } from "../../shared/execution/audit-execution.format.ts";
import AuditList from "../components/AuditList";
import {
	computeTrackerSummary,
	isAuditOverdue,
} from "../utils/dealer-cycle.logic.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { computeSlaState } from "../utils/dealer-audit.sla.ts";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import { useDealerAuditSession } from "../hooks/useDealerAuditAccess";
import { useAllDealerAudits } from "../hooks/useDealerAudits";
import AdminAuditDashboard from "./AdminAuditDashboard";
import RoleAuditDashboard from "../components/RoleAuditDashboard";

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

const dueTime = (audit: DealerAuditListItem): number =>
	audit.dueAt ? new Date(audit.dueAt).getTime() : Number.MAX_SAFE_INTEGER;

const sortByDeadline = (audits: DealerAuditListItem[]): DealerAuditListItem[] =>
	[...audits].sort((a, b) => dueTime(a) - dueTime(b));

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
 * dashboard. Dealers and reviewers get the role dashboard. Both branches are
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

	if (isDealer) return <RoleAuditDashboard role="DEALER" />;
	if (isReviewer) return <RoleAuditDashboard role="REVIEWER" />;
	// Approvers with no admin or review access land on their own dashboard.
	if (!isAdmin && permissions.canApprove && permissions.canViewApprovals)
		return <RoleAuditDashboard role="APPROVER" />;

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				headerText="Dealer Audit Dashboard"
				subtitleText="Every dealer's audit: what is due, pending and completed."
			/>
			<div className="audit-stack">
				<OverviewDashboard />
			</div>
		</PageSectionLayout>
	);
}
