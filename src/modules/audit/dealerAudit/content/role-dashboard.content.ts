// modules/audit/dealerAudit/dashboard/role-dashboard.content.ts
//
// Copy for the dealer and reviewer dashboards. Calendar and score band copy
// is shared with the admin dashboard (admin-dashboard.content.ts). Row action
// labels come from dealer-cycle.content.ts. Placeholders use {name} and go
// through formatDashboardText.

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
			period: "Period",
			status: "Status",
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
} as const;
