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

	// Dashboard cards: reviewers and dealers side by side.
	cards: {
		viewAll: "View all",
		loading: "Loading…",
		reviewer: {
			title: "Reviewers",
			subtitle: "{count} reviewers · open audits each",
			openOf: "{open} open of {total}",
			outlets: "{count} outlets",
			outletsOne: "1 outlet",
			zones: "{count} zones",
			zonesOne: "1 zone",
			pastDue: "{count} past due",
			empty: "No reviewers have audits yet.",
			more: "+{count} more reviewers",
		},
		dealer: {
			title: "Dealers",
			subtitle: "{count} dealers · current stage",
			searchPlaceholder: "Search dealer, code or location",
			empty: "No dealers to show.",
			noMatch: "No dealers match your search.",
			noAudit: "No audit",
			more: "+{count} more dealers",
		},
		office: {
			ariaLabel: "Office type",
			ALL: "All",
			HEAD_OFFICE: "HO",
			BRANCH_OFFICE: "BO",
		},
	},

	// Audit tracker by reviewer.
	reviewerTracker: {
		title: "Audit tracker: by reviewer",
		subtitle:
			"Every reviewer with the audits assigned to them, their status and due dates.",
		back: "Dashboard",
		searchPlaceholder: "Search reviewer, dealer, code or audit",
		sortLabel: "Sort reviewers by",
		sort: {
			open: "Most open audits",
			pastDue: "Most past due",
			name: "Name A to Z",
		},
		summary: "{open} open · {total} total · {outlets} outlets",
		pastDue: "{count} past due",
		showClosed: "Include closed audits",
		noAudits: "No audits match.",
		noReviewers: "No reviewers match these filters.",
		expand: "Show audits",
		collapse: "Hide audits",
		reviewerLabel: "Reviewer",
	},

	// Audit tracker by dealer.
	dealerTracker: {
		title: "Audit tracker: by dealer",
		subtitle:
			"Each dealer with the audit assigned, the reviewer and where it stands.",
		back: "Dashboard",
		searchPlaceholder: "Search dealer, code, location, audit or reviewer",
		stageLabel: "Stage",
		stageAll: "All stages",
		reviewerLabel: "Reviewer",
		reviewerAll: "All reviewers",
		sortLabel: "Sort by",
		sort: {
			urgency: "Needs attention first",
			name: "Dealer A to Z",
			due: "Due date",
		},
		count: "{shown} of {total} dealers",
		columns: {
			dealer: "Dealer",
			office: "Office",
			zone: "Zone",
			audit: "Audit",
			reviewer: "Reviewer",
			stage: "Stage",
			due: "Due",
		},
		noMatch: "No dealers match these filters.",
		clear: "Clear filters",
		auditsExtra: "+{count} more audits",
	},

	// Audit cycles on the audit listing, and the cycle detail page.
	cycles: {
		tabs: {
			ariaLabel: "Audit listing view",
			cycles: "Audit cycles",
			audits: "All dealer audits",
		},
		searchPlaceholder: "Search cycle, period or template",
		statusLabel: "Status",
		statusAll: "All cycles",
		statusActive: "Active",
		statusClosed: "Closed",
		sortLabel: "Sort by",
		sort: {
			due: "Due date",
			dealers: "Most dealers",
			name: "Name A to Z",
		},
		count: "{shown} of {total} cycles",
		columns: {
			cycle: "Audit cycle",
			period: "Period",
			dueDate: "Due date",
			dealers: "Dealers",
			reviewers: "Reviewers",
			progress: "Progress",
			status: "Status",
		},
		dealersSplit: "{ho} HO · {bo} BO",
		reviewersCount: "{count} reviewers",
		progress: "{closed} of {total} closed",
		pastDue: "{count} past due",
		noDue: "No due date",
		launched: "Launched {date}",
		open: "Open cycle",
		empty: "No audit cycles yet.",
		noMatch: "No cycles match these filters.",
		loadError: "Could not load audit cycles.",
		retry: "Try again",
		legacyNote: "Audits created before cycles were tracked are grouped by period.",

		detail: {
			notFound: "This audit cycle was not found.",
			back: "Audits",
			sectionDetails: "Audit details",
			sectionReviewers: "Reviewers",
			sectionStages: "Progress by stage",
			sectionDealers: "Dealers in this cycle",
			fields: {
				period: "Period",
				template: "Template",
				launched: "Launched",
				due: "Due date",
				dealers: "Dealers assigned",
				outlets: "Head office / Branch office",
				reviewers: "Reviewers",
				status: "Cycle status",
			},
			kpi: {
				dealers: "Dealers assigned",
				reviewers: "Reviewers",
				open: "Open audits",
				pastDue: "Past due",
			},
			reviewerColumns: {
				reviewer: "Reviewer",
				dealers: "Dealers",
				zones: "Zones",
				open: "Open",
				pastDue: "Past due",
			},
			dealerSearch: "Search dealer, code, location or reviewer",
			reviewerFilter: "Reviewer",
			reviewerFilterAll: "All reviewers",
			noDealers: "No dealers match these filters.",
			dueIn: "Due {date}",
		},
	},
} as const;
