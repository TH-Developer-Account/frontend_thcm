// modules/audit/dealerAudit/content/admin-load.content.ts
//
// Copy for the admin "load" views (by reviewer, by dealer) and their filters.
// Shared stage and office labels live here too, so the role dashboards use the
// same words. Placeholders use {name} and go through formatDashboardText from
// admin-dashboard.content.ts.

export const adminLoadContent = {
	lens: {
		ariaLabel: "Group audits by",
		reviewer: "By reviewer",
		dealer: "By dealer",
	},

	empty: "No audits in this cycle yet.",

	filters: {
		searchPlaceholder: "Search dealer, code, location, audit or reviewer",
		zoneLabel: "Zone",
		zoneAll: "All zones",
		zoneNone: "No zone",
		focusLabel: "Show",
		noMatch: "No audits match these filters.",
		focusOptions: {
			ALL: "All audits",
			PAST_DUE: "Past due",
			DUE_SOON: "Due in the next 30 days",
			NOT_STARTED: "Not started",
			DEALER_FILLING: "Dealer filling",
			AWAITING_REVIEW: "Awaiting reviewer",
			IN_REVIEW: "Under review",
			DEALER_CLARIFICATION: "Dealer clarification",
			AWAITING_APPROVAL: "Awaiting approval",
			CLOSED: "Closed, rejected, cancelled or expired",
		},
	},

	stages: {
		NOT_STARTED: "Not started",
		DEALER_FILLING: "Dealer filling",
		AWAITING_REVIEW: "Awaiting reviewer",
		IN_REVIEW: "Under review",
		DEALER_CLARIFICATION: "Dealer clarification",
		AWAITING_APPROVAL: "Awaiting approval",
		CLOSED: "Closed",
	},

	waitingOn: {
		DEALER: "Waiting on dealer",
		REVIEWER: "Waiting on reviewer",
		APPROVER: "Waiting on approver",
	},

	officeTypes: {
		HEAD_OFFICE: "Head office (HO)",
		BRANCH_OFFICE: "Branch office (BO)",
		none: "Office type not set",
	},

	kpi: {
		open: {
			label: "Open audits",
			hint: "of {total} in this cycle",
		},
		withReviewer: {
			label: "With reviewer",
			hint: "{unassigned} open audits have no reviewer",
		},
		withDealer: {
			label: "With dealer",
			hint: "{clarification} need a clarification answer",
		},
		pastDue: {
			label: "Past due",
			hint: "Open and past the due date",
		},
	},

	reviewer: {
		title: "Reviewer load",
		unassigned: "No reviewer yet",
		viewAudits: "View audits",
		columns: {
			reviewer: "Reviewer",
			open: "Open",
			awaitingReview: "Awaiting review",
			inReview: "Under review",
			clarification: "Dealer clarification",
			awaitingApproval: "Awaiting approval",
			pastDue: "Past due",
			nextDue: "Next due",
			action: "Audits",
		},
	},

	dealer: {
		title: "Dealer load",
		zoneSummary: "{dealers} dealers · {audits} audits · {pastDue} past due",
		auditsCount: "{open} open of {total}",
		moreAudits: "+{count} more",
		viewAudits: "View audits",
		columns: {
			dealer: "Dealer",
			audits: "Audits",
			stage: "Stage",
			status: "Status",
			reviewer: "Reviewer",
			due: "Due",
			action: "Audits",
		},
	},

	detail: {
		reviewerTitle: "{name}: {count} open audits",
		dealerTitle: "{dealer}: {count} audits",
		pendingToday: "Today",
		pendingDays: "{days} working days",
		pickHint: "Select a reviewer or dealer to see its audits here.",
		columns: {
			dealer: "Dealer",
			zone: "Zone",
			office: "Office type",
			period: "Period",
			pending: "Pending",
			stage: "Stage",
			status: "Status",
			reviewer: "Reviewer",
			due: "Due",
			action: "Action",
		},
	},

	export: {
		copy: "Copy image",
		download: "Download PNG",
		copied: "Copied to clipboard",
		failed: "Could not export this chart",
	},

	report: {
		saveAsPdf: "Save as PDF",
	},
} as const;
