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
		title: "Dashboard",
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

	/** Titles and empty messages for the list under the metric cards. */
	panels: {
		upcoming: {
			title: "Upcoming audits",
			empty: "Nothing is due in the next 30 days.",
		},
		pending: {
			title: "Pending action",
			empty: "Nothing is waiting on a reviewer, the dealer or an approver.",
		},
		completed: {
			title: "Completed audits",
			empty: "No audits have been completed yet.",
		},
		overdue: {
			title: "Overdue audits",
			empty: "No audits are overdue.",
		},
	},

	listTools: {
		searchPlaceholder: "Search dealer, code, location or reviewer",
		sortLabel: "Sort by",
		sort: {
			due: "Due date",
			dealer: "Dealer name",
			reviewer: "Reviewer",
		},
		noMatch: "No audits match your search.",
		seeAll: "See all audits",
		actionColumn: "Action",
	},

	rowActions: {
		open: "Open",
		remind: "Remind dealer",
		assignReviewer: "Assign reviewer",
		changeReviewer: "Change reviewer",
		viewReport: "View report",
		more: "More actions for {dealer}",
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
		dayAria: "{date}, {count} audits",
		dayEmpty: "No audits are due on this day.",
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
		unscored: "Not scored yet",
		labels: {
			excellent: "90%-100%",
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
		subtitle: "Audits that needs your action",
		empty: "Nothing needs action right now.",
		emptyHelp:
			"Overdue, clarification, approval and review items show up here.",
		showing: "Showing {shown} of {total}",
		open: "Open {dealer} audit",
		openCount: "{count} open",
		overdue: "Overdue",
		dueOn: "Due {date}",
	},

	reviewerWorkload: {
		title: "Reviewer workload",
		empty: "No reviewers have open audits.",
		unassigned: "Audits without a reviewer",
		detail: "{inReview} in review · {overdue} overdue",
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
