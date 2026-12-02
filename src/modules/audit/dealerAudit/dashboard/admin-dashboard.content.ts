// modules/audit/dealerAudit/dashboard/admin-dashboard.content.ts
//
// All copy for the admin dashboard. Same style as dealer-cycle.content.ts:
// short, plain sentences. Placeholders use {name} and go through
// formatDashboardText.

export type DashboardTone =
	| "notStarted"
	| "inProgress"
	| "review"
	| "clarification"
	| "completed"
	| "overdue"
	| "neutral";

export type StatusMixKey =
	| "notStarted"
	| "inProgress"
	| "awaitingReview"
	| "clarification"
	| "awaitingApproval"
	| "closed"
	| "other";

export type ScoreBandKey = "excellent" | "good" | "fair" | "poor";

export const formatDashboardText = (
	template: string,
	vars: Record<string, string | number>,
): string =>
	template.replace(/\{(\w+)\}/g, (match, key: string) =>
		key in vars ? String(vars[key]) : match,
	);

export const adminDashboardContent = {
	header: {
		title: "Dealer Audit — Admin Dashboard",
		subtitle: "Every dealer's audit: what is due, pending and completed.",
	},

	newCycle: "New audit cycle",

	kpi: {
		upcoming: {
			label: "Upcoming audits",
			hint: "Due in the next 30 days",
		},
		pending: {
			label: "Pending action",
			hint: "Review, clarification and approval",
		},
		completed: {
			label: "Completed",
			hint: "of {total} audits in cycle",
		},
		overdue: {
			label: "Overdue",
			hint: "Past due and not yet closed",
		},
	},

	calendar: {
		title: "Audit calendar",
		previous: "Previous month",
		next: "Next month",
		today: "Today",
		weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
		empty: "No audits are due this month.",
		more: "+{count} more",
		chipLabel: "{dealer}, {status}, due {date}",
		legend: {
			notStarted: "Not started",
			inProgress: "In progress",
			review: "With reviewer",
			clarification: "Dealer fixes",
			completed: "Completed",
			overdue: "Overdue",
			neutral: "Other",
		} satisfies Record<DashboardTone, string>,
	},

	statusMix: {
		title: "Audit status mix",
		total: "{count} audits",
		centerLabel: "audits",
		empty: "No audits in this cycle yet.",
		labels: {
			notStarted: "Not started",
			inProgress: "In progress",
			awaitingReview: "Awaiting review",
			clarification: "Dealer clarification",
			awaitingApproval: "Awaiting approval",
			closed: "Closed",
			other: "Other",
		} satisfies Record<StatusMixKey, string>,
	},

	scoreDistribution: {
		title: "Score distribution",
		average: "Average {score}",
		centerLabel: "scored",
		empty: "No audits have a final score yet.",
		labels: {
			excellent: "90% and above",
			good: "75–89%",
			fair: "60–74%",
			poor: "Below 60%",
		} satisfies Record<ScoreBandKey, string>,
	},

	upcoming: {
		title: "Upcoming audits",
		empty: "Nothing is due in the next 30 days.",
		columns: {
			due: "Due",
			dealer: "Dealer",
			period: "Period",
			status: "Status",
			reviewer: "Reviewer",
		},
		tableLabel: "Audits due in the next 30 days",
		noReviewer: "—",
		open: "Open {dealer} audit",
	},

	needsAction: {
		title: "Needs action",
		empty: "Nothing needs action right now.",
		showing: "Showing {shown} of {total}",
		open: "Open {dealer} audit",
	},

	common: {
		loading: "Loading audits…",
		loadingSummary: "Loading summary…",
		dash: "—",
		summaryError: "Could not load the audit summary.",
		listError: "Could not load audits.",
		retry: "Retry",
	},
} as const;
