// modules/audit/dealerAudit/utils/dashboard-load.logic.ts
//
// Pure functions for the admin "load" views: open audits per reviewer, and
// audits per dealer grouped by zone and office type. Also the stage model every
// dashboard uses to say where an audit sits. No React, no fetching: it runs on
// the audit list the dashboard already loads.
//
// "Past due" means open and past its due instant, in any stage. The shared
// isAuditOverdue rule only tracks dealer-side stages, so reviewer and approver
// views use isPastDue instead.

import type { DealerFacilityType } from "../types/dealer-template.types.ts";
import type {
	DealerAuditListItem,
	DealerAuditStatus,
} from "../types/dealer-audit.types.ts";
import { assertNever, isTerminalAuditStatus } from "./dealer-audit.status.ts";
import {
	UPCOMING_WINDOW_DAYS,
	getDaysUntilDue,
	searchAudits,
} from "./admin-dashboard.logic.ts";

// ── Stage ─────────────────────────────────────────────────────────────

/**
 * Where an audit sits in the workflow: seven stages. Rejected, cancelled and
 * expired audits sit in CLOSED; their status says which.
 */
export type AuditStage =
	| "NOT_STARTED"
	| "DEALER_FILLING"
	| "AWAITING_REVIEW"
	| "IN_REVIEW"
	| "DEALER_CLARIFICATION"
	| "AWAITING_APPROVAL"
	| "CLOSED";

/** Workflow order. Used for filter menus and sorting. */
export const AUDIT_STAGE_ORDER: readonly AuditStage[] = [
	"NOT_STARTED",
	"DEALER_FILLING",
	"AWAITING_REVIEW",
	"IN_REVIEW",
	"DEALER_CLARIFICATION",
	"AWAITING_APPROVAL",
	"CLOSED",
];

/** Maps every status to a stage. assertNever makes a new status a compile error. */
export const getAuditStage = (status: DealerAuditStatus): AuditStage => {
	switch (status) {
		case "DRAFT":
			return "NOT_STARTED";
		case "IN_PROGRESS":
			return "DEALER_FILLING";
		case "SUBMITTED":
		case "RESUBMITTED":
			return "AWAITING_REVIEW";
		case "UNDER_REVIEW":
			return "IN_REVIEW";
		case "CLARIFICATION_REQUIRED":
		case "RECTIFICATION_IN_PROGRESS":
			return "DEALER_CLARIFICATION";
		case "PENDING_APPROVAL":
			return "AWAITING_APPROVAL";
		case "APPROVED":
		case "IMPROVEMENT_REQUIRED":
		case "CLOSED":
			return "CLOSED";
		case "REJECTED":
		case "CANCELLED":
		case "EXPIRED":
			return "CLOSED";
		default:
			return assertNever(status);
	}
};

/** Open means not in a terminal status. Same rule the reviewer load uses. */
export const isOpenAudit = (
	item: Pick<DealerAuditListItem, "status">,
): boolean => !isTerminalAuditStatus(item.status);

/** Open and past its due instant, in any stage. */
export const isPastDue = (
	item: Pick<DealerAuditListItem, "status" | "dueAt">,
	now: Date = new Date(),
): boolean => {
	if (!item.dueAt || !isOpenAudit(item)) return false;
	const due = Date.parse(item.dueAt);
	return !Number.isNaN(due) && due < now.getTime();
};

/** Open and due from today through the upcoming window. */
export const isDueSoon = (
	item: Pick<DealerAuditListItem, "status" | "dueAt">,
	now: Date = new Date(),
): boolean => {
	if (!isOpenAudit(item)) return false;
	const days = getDaysUntilDue(item.dueAt, now);
	return days !== null && days >= 0 && days <= UPCOMING_WINDOW_DAYS;
};

/**
 * Weekdays (Monday to Friday) after `from`'s day, up to and including `to`'s day.
 * Zero when `to` is not after `from`. Holidays are not observed.
 */
export const countWorkingDays = (from: Date, to: Date): number => {
	const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
	const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
	let count = 0;
	while (cursor < end) {
		cursor.setDate(cursor.getDate() + 1);
		const weekday = cursor.getDay();
		if (weekday !== 0 && weekday !== 6) count += 1;
	}
	return count;
};

/**
 * Working days an open audit has been pending, counted from its last change.
 * The last change stands in for when the current stage began.
 */
export const getPendingWorkingDays = (
	item: Pick<DealerAuditListItem, "updatedAt">,
	now: Date = new Date(),
): number => {
	const since = Date.parse(item.updatedAt);
	return Number.isNaN(since) ? 0 : countWorkingDays(new Date(since), now);
};

/** Soonest due first. Undated audits go last. */
export const compareDueAt = (
	a: Pick<DealerAuditListItem, "dueAt">,
	b: Pick<DealerAuditListItem, "dueAt">,
): number => {
	const x = a.dueAt ? Date.parse(a.dueAt) : Number.POSITIVE_INFINITY;
	const y = b.dueAt ? Date.parse(b.dueAt) : Number.POSITIVE_INFINITY;
	if (x === y) return 0;
	return x < y ? -1 : 1;
};

// ── Filters ───────────────────────────────────────────────────────────

/** "ALL", the two deadline views, or one stage. */
export type AuditFocus = "ALL" | "PAST_DUE" | "DUE_SOON" | AuditStage;

/** Sentinel zone meaning "every zone". */
export const ALL_ZONES = "ALL";
/** Sentinel zone for dealerships with no zone yet. */
export const NO_ZONE = "__NO_ZONE__";

export const matchesFocus = (
	item: DealerAuditListItem,
	focus: AuditFocus,
	now: Date = new Date(),
): boolean => {
	switch (focus) {
		case "ALL":
			return true;
		case "PAST_DUE":
			return isPastDue(item, now);
		case "DUE_SOON":
			return isDueSoon(item, now);
		default:
			return getAuditStage(item.status) === focus;
	}
};

export interface LoadFilters {
	/** Matches dealer, code, location, audit number or reviewer. */
	query: string;
	/** ALL_ZONES, NO_ZONE, or a zone name. */
	zone: string;
	focus: AuditFocus;
}

/** Applies zone, then focus, then search. */
export const filterLoadAudits = (
	items: readonly DealerAuditListItem[],
	filters: LoadFilters,
	now: Date = new Date(),
): DealerAuditListItem[] => {
	const inZone = items.filter((item) => {
		if (filters.zone === ALL_ZONES) return true;
		if (filters.zone === NO_ZONE) return item.zone === null;
		return item.zone === filters.zone;
	});
	const inFocus = inZone.filter((item) =>
		matchesFocus(item, filters.focus, now),
	);
	return searchAudits(inFocus, filters.query);
};

/** Zone names in the list, A to Z. */
export const getZoneNames = (items: readonly DealerAuditListItem[]): string[] => {
	const names = new Set<string>();
	for (const item of items) {
		if (item.zone) names.add(item.zone);
	}
	return [...names].sort((a, b) => a.localeCompare(b));
};

/** True when at least one audit has no zone. Drives the "No zone" option. */
export const hasUnzonedAudits = (items: readonly DealerAuditListItem[]): boolean =>
	items.some((item) => item.zone === null);

// ── Summary (page KPI cards) ──────────────────────────────────────────

export interface LoadSummary {
	total: number;
	open: number;
	/** Awaiting a reviewer or under review. */
	withReviewer: number;
	/** Not started, being filled, or with the dealer for clarification. */
	withDealer: number;
	clarification: number;
	/** Open audits with no reviewer assigned. */
	unassigned: number;
	pastDue: number;
}

export const getLoadSummary = (
	items: readonly DealerAuditListItem[],
	now: Date = new Date(),
): LoadSummary => {
	const summary: LoadSummary = {
		total: items.length,
		open: 0,
		withReviewer: 0,
		withDealer: 0,
		clarification: 0,
		unassigned: 0,
		pastDue: 0,
	};
	for (const item of items) {
		if (!isOpenAudit(item)) continue;
		const stage = getAuditStage(item.status);
		summary.open += 1;
		if (stage === "AWAITING_REVIEW" || stage === "IN_REVIEW") {
			summary.withReviewer += 1;
		}
		if (
			stage === "NOT_STARTED" ||
			stage === "DEALER_FILLING" ||
			stage === "DEALER_CLARIFICATION"
		) {
			summary.withDealer += 1;
		}
		if (stage === "DEALER_CLARIFICATION") summary.clarification += 1;
		if (!item.assignedReviewer) summary.unassigned += 1;
		if (isPastDue(item, now)) summary.pastDue += 1;
	}
	return summary;
};

// ── Reviewer load ─────────────────────────────────────────────────────

export const UNASSIGNED_REVIEWER_KEY = "__UNASSIGNED__";

export interface ReviewerLoadRow {
	/** Reviewer id, or UNASSIGNED_REVIEWER_KEY. */
	key: string;
	/** Null on the unassigned row. */
	reviewerName: string | null;
	/** Open audits for this reviewer, every stage. */
	open: number;
	awaitingReview: number;
	inReview: number;
	clarification: number;
	awaitingApproval: number;
	pastDue: number;
	/** Open audits, soonest due first. Undated ones last. */
	audits: DealerAuditListItem[];
	/** Soonest dated open audit, or null when none has a due date. */
	nextDue: DealerAuditListItem | null;
}

const countStage = (
	audits: readonly DealerAuditListItem[],
	stage: AuditStage,
): number => audits.filter((audit) => getAuditStage(audit.status) === stage).length;

const buildReviewerRow = (
	key: string,
	reviewerName: string | null,
	audits: DealerAuditListItem[],
	now: Date,
): ReviewerLoadRow => {
	const sorted = [...audits].sort(compareDueAt);
	return {
		key,
		reviewerName,
		open: sorted.length,
		awaitingReview: countStage(sorted, "AWAITING_REVIEW"),
		inReview: countStage(sorted, "IN_REVIEW"),
		clarification: countStage(sorted, "DEALER_CLARIFICATION"),
		awaitingApproval: countStage(sorted, "AWAITING_APPROVAL"),
		pastDue: sorted.filter((audit) => isPastDue(audit, now)).length,
		audits: sorted,
		nextDue: sorted.find((audit) => audit.dueAt !== null) ?? null,
	};
};

/**
 * One row per reviewer with open audits, busiest first. The unassigned row,
 * when there is one, comes first. Reviewers with nothing open are not listed.
 */
export const getReviewerLoadRows = (
	items: readonly DealerAuditListItem[],
	now: Date = new Date(),
): ReviewerLoadRow[] => {
	const groups = new Map<
		string,
		{ name: string; audits: DealerAuditListItem[] }
	>();
	const unassigned: DealerAuditListItem[] = [];

	for (const item of items) {
		if (!isOpenAudit(item)) continue;
		const reviewer = item.assignedReviewer;
		if (!reviewer) {
			unassigned.push(item);
			continue;
		}
		const group = groups.get(reviewer.id) ?? { name: reviewer.name, audits: [] };
		group.audits.push(item);
		groups.set(reviewer.id, group);
	}

	const rows = [...groups.entries()]
		.map(([key, group]) => buildReviewerRow(key, group.name, group.audits, now))
		.sort(
			(a, b) =>
				b.open - a.open ||
				(a.reviewerName ?? "").localeCompare(b.reviewerName ?? ""),
		);

	if (unassigned.length === 0) return rows;
	return [
		buildReviewerRow(UNASSIGNED_REVIEWER_KEY, null, unassigned, now),
		...rows,
	];
};

// ── Dealer load (zone → office type → dealer) ─────────────────────────

export interface DealerLoadRow {
	/** Dealer id and office type, so HO and BO rows stay separate. */
	key: string;
	dealerId: string;
	dealerName: string;
	dealerCode: string | null;
	location: string;
	zone: string | null;
	facilityType: DealerFacilityType | null;
	/** Every audit in the filtered list, soonest due first. */
	audits: DealerAuditListItem[];
	open: number;
	pastDue: number;
	/** Reviewer names on open audits, A to Z. Empty when none is assigned. */
	reviewers: string[];
	/** Soonest-due open audit, else the latest updated one. Drives stage, status and due. */
	primary: DealerAuditListItem;
}

const buildDealerRow = (
	key: string,
	head: DealerAuditListItem,
	audits: DealerAuditListItem[],
	now: Date,
): DealerLoadRow => {
	const sorted = [...audits].sort(compareDueAt);
	const open = sorted.filter(isOpenAudit);
	const latestUpdated = sorted.reduce(
		(best, audit) => (audit.updatedAt > best.updatedAt ? audit : best),
		head,
	);
	const reviewers = [
		...new Set(
			open.flatMap((audit) =>
				audit.assignedReviewer ? [audit.assignedReviewer.name] : [],
			),
		),
	].sort((a, b) => a.localeCompare(b));

	return {
		key,
		dealerId: head.dealerId,
		dealerName: head.dealerName,
		dealerCode: head.dealerCode,
		location: head.location,
		zone: head.zone,
		facilityType: head.facilityType,
		audits: sorted,
		open: open.length,
		pastDue: open.filter((audit) => isPastDue(audit, now)).length,
		reviewers,
		primary: open[0] ?? latestUpdated,
	};
};

export interface DealerLoadOffice {
	facilityType: DealerFacilityType | null;
	rows: DealerLoadRow[];
}

export interface DealerLoadZone {
	/** Null for dealerships with no zone. */
	zone: string | null;
	dealers: number;
	audits: number;
	open: number;
	pastDue: number;
	/** Head office first, then branch office, then unset. */
	offices: DealerLoadOffice[];
}

const OFFICE_RANK: Record<DealerFacilityType, number> = {
	HEAD_OFFICE: 0,
	BRANCH_OFFICE: 1,
};

const officeRank = (value: DealerFacilityType | null): number =>
	value === null ? 2 : OFFICE_RANK[value];

/**
 * Dealers grouped by zone, then by office type. Zones A to Z with "no zone"
 * last. Dealers within an office are A to Z. Each dealer is counted once per
 * office type, so a dealer with a HO and a BO audit appears in both.
 */
export const getDealerLoadZones = (
	items: readonly DealerAuditListItem[],
	now: Date = new Date(),
): DealerLoadZone[] => {
	const groups = new Map<
		string,
		{ head: DealerAuditListItem; audits: DealerAuditListItem[] }
	>();
	for (const item of items) {
		const key = `${item.dealerId}|${item.facilityType ?? ""}`;
		const group = groups.get(key);
		if (group) group.audits.push(item);
		else groups.set(key, { head: item, audits: [item] });
	}

	const byZone = new Map<string | null, DealerLoadRow[]>();
	for (const [key, group] of [...groups.entries()]) {
		const row = buildDealerRow(key, group.head, group.audits, now);
		const bucket = byZone.get(row.zone);
		if (bucket) bucket.push(row);
		else byZone.set(row.zone, [row]);
	}

	const zones = [...byZone.entries()].map(([zone, rows]): DealerLoadZone => {
		const byOffice = new Map<DealerFacilityType | null, DealerLoadRow[]>();
		for (const row of rows) {
			const bucket = byOffice.get(row.facilityType);
			if (bucket) bucket.push(row);
			else byOffice.set(row.facilityType, [row]);
		}
		const offices = [...byOffice.entries()]
			.sort(([a], [b]) => officeRank(a) - officeRank(b))
			.map(([facilityType, officeRows]) => ({
				facilityType,
				rows: [...officeRows].sort((a, b) =>
					a.dealerName.localeCompare(b.dealerName),
				),
			}));
		return {
			zone,
			dealers: rows.length,
			audits: rows.reduce((sum, row) => sum + row.audits.length, 0),
			open: rows.reduce((sum, row) => sum + row.open, 0),
			pastDue: rows.reduce((sum, row) => sum + row.pastDue, 0),
			offices,
		};
	});

	return zones.sort((a, b) => {
		if (a.zone === b.zone) return 0;
		if (a.zone === null) return 1;
		if (b.zone === null) return -1;
		return a.zone.localeCompare(b.zone);
	});
};

/** Every dealer row across all zones and offices, in display order. */
export const flattenDealerRows = (
	zones: readonly DealerLoadZone[],
): DealerLoadRow[] => zones.flatMap((zone) => zone.offices.flatMap((o) => o.rows));

// ── Reviewer summaries (dashboard card and reviewer tracker) ──────────

export interface ReviewerSummary {
	/** Reviewer id, or UNASSIGNED_REVIEWER_KEY. */
	key: string;
	/** Null on the unassigned row. */
	reviewerName: string | null;
	/** Audits not yet closed. */
	open: number;
	/** Every audit assigned to this reviewer, open or closed. */
	total: number;
	/** Distinct dealerships (outlets) assigned. */
	outlets: number;
	/** Zones covered, A to Z. */
	zones: string[];
	pastDue: number;
	/** Soonest dated open audit, or null when none has a due date. */
	nextDue: DealerAuditListItem | null;
	/** Every audit for this reviewer, soonest due first. */
	audits: DealerAuditListItem[];
}

const buildReviewerSummary = (
	key: string,
	reviewerName: string | null,
	audits: DealerAuditListItem[],
	now: Date,
): ReviewerSummary => {
	const sorted = [...audits].sort(compareDueAt);
	const open = sorted.filter(isOpenAudit);
	return {
		key,
		reviewerName,
		open: open.length,
		total: sorted.length,
		outlets: new Set(sorted.map((audit) => audit.dealerId)).size,
		zones: [
			...new Set(sorted.flatMap((audit) => (audit.zone ? [audit.zone] : []))),
		].sort((a, b) => a.localeCompare(b)),
		pastDue: open.filter((audit) => isPastDue(audit, now)).length,
		nextDue: open.find((audit) => audit.dueAt !== null) ?? null,
		audits: sorted,
	};
};

/**
 * One row per reviewer who has any audit in the list, busiest (most open) first.
 * Unlike getReviewerLoadRows, a reviewer with nothing open is still listed, so
 * the full team is visible. Open audits with no reviewer get a row first.
 */
export const getReviewerSummaries = (
	items: readonly DealerAuditListItem[],
	now: Date = new Date(),
): ReviewerSummary[] => {
	const groups = new Map<
		string,
		{ name: string; audits: DealerAuditListItem[] }
	>();
	const unassigned: DealerAuditListItem[] = [];

	for (const item of items) {
		const reviewer = item.assignedReviewer;
		if (!reviewer) {
			if (isOpenAudit(item)) unassigned.push(item);
			continue;
		}
		const group = groups.get(reviewer.id) ?? { name: reviewer.name, audits: [] };
		group.audits.push(item);
		groups.set(reviewer.id, group);
	}

	const rows = [...groups.entries()]
		.map(([key, group]) =>
			buildReviewerSummary(key, group.name, group.audits, now),
		)
		.sort(
			(a, b) =>
				b.open - a.open ||
				(a.reviewerName ?? "").localeCompare(b.reviewerName ?? ""),
		);

	if (unassigned.length === 0) return rows;
	return [
		buildReviewerSummary(UNASSIGNED_REVIEWER_KEY, null, unassigned, now),
		...rows,
	];
};

// ── Dealer rows for the dashboard card and dealer tracker ─────────────

export type OfficeFilter = "ALL" | DealerFacilityType;

/** Dealers needing attention first: past due, then soonest due, closed last. */
export const sortDealerRowsByUrgency = (
	rows: readonly DealerLoadRow[],
): DealerLoadRow[] =>
	[...rows].sort((a, b) => {
		const aOpen = a.open > 0 ? 0 : 1;
		const bOpen = b.open > 0 ? 0 : 1;
		if (aOpen !== bOpen) return aOpen - bOpen;
		if (a.pastDue !== b.pastDue) return b.pastDue - a.pastDue;
		return (
			compareDueAt(a.primary, b.primary) ||
			a.dealerName.localeCompare(b.dealerName)
		);
	});

/** Counts for the All / HO / BO toggle, taken before the toggle is applied. */
export const countByOffice = (
	rows: readonly DealerLoadRow[],
): Record<OfficeFilter, number> => ({
	ALL: rows.length,
	HEAD_OFFICE: rows.filter((row) => row.facilityType === "HEAD_OFFICE").length,
	BRANCH_OFFICE: rows.filter((row) => row.facilityType === "BRANCH_OFFICE")
		.length,
});

export const filterDealerRowsByOffice = (
	rows: readonly DealerLoadRow[],
	office: OfficeFilter,
): DealerLoadRow[] =>
	office === "ALL" ? [...rows] : rows.filter((row) => row.facilityType === office);

/** Matches dealer name, code, location, zone or reviewer name. */
export const searchDealerRows = (
	rows: readonly DealerLoadRow[],
	query: string,
): DealerLoadRow[] => {
	const needle = query.trim().toLowerCase();
	if (!needle) return [...rows];
	return rows.filter((row) =>
		[row.dealerName, row.dealerCode, row.location, row.zone, ...row.reviewers]
			.filter((part): part is string => Boolean(part))
			.some((part) => part.toLowerCase().includes(needle)),
	);
};

// ── Audit cycles (audit listing and cycle details) ────────────────────

export interface CycleReviewerRow {
	/** Reviewer id, or UNASSIGNED_REVIEWER_KEY. */
	key: string;
	reviewerName: string | null;
	/** Dealers this reviewer covers in the cycle. */
	dealers: number;
	zones: string[];
	open: number;
	pastDue: number;
}

export interface AuditCycleSummary {
	/** Cycle id, or a label-based key for audits that pre-date cycles. */
	key: string;
	name: string;
	period: DealerAuditListItem["period"];
	templateNames: string[];
	launchedAt: string | null;
	dueAt: string | null;
	audits: DealerAuditListItem[];
	/** Distinct dealerships in the cycle. */
	dealers: number;
	headOffice: number;
	branchOffice: number;
	open: number;
	closed: number;
	pastDue: number;
	unassigned: number;
	reviewers: CycleReviewerRow[];
	/** Audits per stage, every stage present. */
	stages: Record<AuditStage, number>;
	status: "ACTIVE" | "CLOSED";
}

export const LEGACY_CYCLE_PREFIX = "legacy:";

const cycleKeyOf = (audit: DealerAuditListItem): string =>
	audit.cycleId ??
	`${LEGACY_CYCLE_PREFIX}${audit.period.type}-${audit.period.year}-${audit.period.quarter ?? 0}`;

const latestDueAt = (audits: readonly DealerAuditListItem[]): string | null => {
	let best: string | null = null;
	for (const audit of audits) {
		if (audit.dueAt && (best === null || audit.dueAt > best)) best = audit.dueAt;
	}
	return best;
};

const buildCycleSummary = (
	key: string,
	audits: DealerAuditListItem[],
	now: Date,
	formatPeriod: (period: DealerAuditListItem["period"]) => string,
): AuditCycleSummary => {
	const sorted = [...audits].sort(compareDueAt);
	const head = sorted[0];
	const open = sorted.filter((audit) => getAuditStage(audit.status) !== "CLOSED");
	const stages = Object.fromEntries(
		AUDIT_STAGE_ORDER.map((stage) => [stage, 0]),
	) as Record<AuditStage, number>;
	for (const audit of sorted) stages[getAuditStage(audit.status)] += 1;

	const templateNames = [...new Set(sorted.map((audit) => audit.templateName))];
	const byReviewer = new Map<
		string,
		{ name: string | null; audits: DealerAuditListItem[] }
	>();
	for (const audit of sorted) {
		const reviewer = audit.assignedReviewer;
		const id = reviewer?.id ?? UNASSIGNED_REVIEWER_KEY;
		const group = byReviewer.get(id) ?? {
			name: reviewer?.name ?? null,
			audits: [],
		};
		group.audits.push(audit);
		byReviewer.set(id, group);
	}
	const reviewers = [...byReviewer.entries()]
		.map(([id, group]): CycleReviewerRow => ({
			key: id,
			reviewerName: group.name,
			dealers: new Set(group.audits.map((audit) => audit.dealerId)).size,
			zones: [
				...new Set(
					group.audits.flatMap((audit) => (audit.zone ? [audit.zone] : [])),
				),
			].sort((a, b) => a.localeCompare(b)),
			open: group.audits.filter((audit) => getAuditStage(audit.status) !== "CLOSED")
				.length,
			pastDue: group.audits.filter((audit) => isPastDue(audit, now)).length,
		}))
		.sort((a, b) => {
			if (a.reviewerName === null) return -1;
			if (b.reviewerName === null) return 1;
			return a.reviewerName.localeCompare(b.reviewerName);
		});

	const period = head.period;
	return {
		key,
		name:
			head.cycleName ??
			`${formatPeriod(period)} · ${templateNames[0] ?? ""}`.replace(/ · $/, ""),
		period,
		templateNames,
		launchedAt: head.cycleLaunchedAt ?? null,
		dueAt: head.cycleDueAt ?? latestDueAt(sorted),
		audits: sorted,
		dealers: new Set(sorted.map((audit) => audit.dealerId)).size,
		headOffice: sorted.filter((audit) => audit.facilityType === "HEAD_OFFICE")
			.length,
		branchOffice: sorted.filter(
			(audit) => audit.facilityType === "BRANCH_OFFICE",
		).length,
		open: open.length,
		closed: sorted.length - open.length,
		pastDue: sorted.filter((audit) => isPastDue(audit, now)).length,
		unassigned: open.filter((audit) => !audit.assignedReviewer).length,
		reviewers,
		stages,
		status: open.length > 0 ? "ACTIVE" : "CLOSED",
	};
};

/**
 * Groups the audit list into cycles. Active cycles come first, soonest due
 * first; closed cycles follow, newest first. Audits that pre-date cycles are
 * grouped by period so they still appear.
 */
export const getAuditCycles = (
	items: readonly DealerAuditListItem[],
	formatPeriod: (period: DealerAuditListItem["period"]) => string,
	now: Date = new Date(),
): AuditCycleSummary[] => {
	const groups = new Map<string, DealerAuditListItem[]>();
	for (const item of items) {
		const key = cycleKeyOf(item);
		const bucket = groups.get(key);
		if (bucket) bucket.push(item);
		else groups.set(key, [item]);
	}
	const cycles = [...groups.entries()].map(([key, audits]) =>
		buildCycleSummary(key, audits, now, formatPeriod),
	);
	const dueMs = (cycle: AuditCycleSummary): number =>
		cycle.dueAt ? Date.parse(cycle.dueAt) : Number.POSITIVE_INFINITY;
	return cycles.sort((a, b) => {
		if (a.status !== b.status) return a.status === "ACTIVE" ? -1 : 1;
		return a.status === "ACTIVE" ? dueMs(a) - dueMs(b) : dueMs(b) - dueMs(a);
	});
};

export const matchesCycleSearch = (
	cycle: AuditCycleSummary,
	query: string,
	formatPeriod: (period: DealerAuditListItem["period"]) => string,
): boolean => {
	const needle = query.trim().toLowerCase();
	if (!needle) return true;
	return [cycle.name, formatPeriod(cycle.period), ...cycle.templateNames]
		.join(" ")
		.toLowerCase()
		.includes(needle);
};
