// modules/audit/dealerAudit/content/role-dashboard.content.ts
//
// Copy for the dealer, reviewer and approver dashboards. Calendar and score band
// copy is shared with the admin dashboard (admin-dashboard.content.ts). Row
// action labels for dealers and reviewers come from dealer-cycle.content.ts.
// Placeholders use {name} and go through formatDashboardText.

type RoleCopyPanel = "upcoming" | "pending" | "inProgress" | "completed" | "overdue";

/** The shape every role's copy is read through. Not every role has every panel. */
export interface RoleCopy {
	title: string;
	seeAll: string;
	kpi: Partial<Record<RoleCopyPanel, { label: string; hint?: string }>>;
	panels: Partial<Record<RoleCopyPanel, { title: string; empty: string }>>;
}

export const roleDashboardContent = {
	common: {
		dash: "—",
		loading: "Loading audits…",
		listError: "Could not load audits.",
		retry: "Retry",
		noMatch: "No audits match your search.",
		showing: "Showing {shown} of {total}",
		loadMore: "Load {count} more",
		searchPlaceholder: "Search dealer, code, location or period",
		sortLabel: "Sort by",
		sort: {
			due: "Due date",
			dealer: "Dealer name",
		},
		columns: {
			dealer: "Dealer",
			zone: "Zone",
			office: "Office type",
			period: "Period",
			stage: "Stage",
			reviewer: "Reviewer",
			due: "Due",
		},
		actionColumn: "Action",
	},

	DEALER: {
		title: "Dashboard",
		seeAll: "All my audits",
		kpi: {
			upcoming: {
				label: "Upcoming audits",
				hint: "Due in the next 30 days",
			},
			pending: {
				label: "To do",
				hint: "{items} items left · {clarifications} to answer",
			},
			inProgress: {
				label: "In progress",
				hint: "Started, not yet approved",
			},
			completed: {
				label: "Completed",
				hint: "Latest score {score}",
			},
			overdue: {
				label: "Overdue",
				hint: "Past due and not yet closed",
			},
		},
		panels: {
			upcoming: {
				title: "Upcoming audits",
				empty: "Nothing is due in the next 30 days.",
			},
			pending: {
				title: "To do",
				empty: "Nothing is waiting on you right now.",
			},
			inProgress: {
				title: "In progress",
				empty: "No audits are in progress.",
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
	},

	REVIEWER: {
		title: "Dashboard",
		seeAll: "Open review queue",
		kpi: {
			upcoming: {
				label: "Reviews due soon",
				hint: "Due in the next 30 days",
			},
			pending: {
				label: "To review",
				hint: "{inReview} in review now",
			},
			inProgress: {
				label: "In progress",
				hint: "In review, with dealer or approver",
			},
			completed: {
				label: "Reviewed",
				hint: "Average score {score}",
			},
			overdue: {
				label: "Overdue",
				hint: "Past due and not yet closed",
			},
		},
		panels: {
			upcoming: {
				title: "Reviews due soon",
				empty: "No reviews are due in the next 30 days.",
			},
			pending: {
				title: "Audits to review",
				empty: "No audits are waiting for your review.",
			},
			inProgress: {
				title: "In progress",
				empty: "No audits are in progress.",
			},
			completed: {
				title: "Reviewed audits",
				empty: "You have not reviewed any audits yet.",
			},
			overdue: {
				title: "Overdue reviews",
				empty: "No reviews are overdue.",
			},
		},
	},

	APPROVER: {
		title: "Dashboard",
		seeAll: "Open approval queue",
		kpi: {
			upcoming: {
				label: "Decisions due soon",
				hint: "Due in the next 30 days",
			},
			pending: {
				label: "Awaiting my decision",
				hint: "Audits waiting for approval",
			},
			completed: {
				label: "Decided",
				hint: "Approved, rejected or sent back",
			},
			overdue: {
				label: "Overdue",
				hint: "Past due and not yet decided",
			},
		},
		panels: {
			upcoming: {
				title: "Decisions due soon",
				empty: "No decisions are due in the next 30 days.",
			},
			pending: {
				title: "Awaiting my decision",
				empty: "No audits are waiting for an approval.",
			},
			completed: {
				title: "Decided audits",
				empty: "You have not decided any audits yet.",
			},
			overdue: {
				title: "Overdue decisions",
				empty: "No decisions are overdue.",
			},
		},
		actions: {
			decide: "Review decision",
			viewReport: "View report",
			view: "View status",
		},
	},
} as const;
