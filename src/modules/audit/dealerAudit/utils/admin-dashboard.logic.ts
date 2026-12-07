// modules/audit/dealerAudit/dashboard/admin-dashboard.logic.ts
//
// Pure functions for the admin dashboard. No React, no fetching.
//
// Day handling: a due date is a CALENDAR DAY, not an instant. Keys are
// "YYYY-MM-DD" strings. Due dates are read with toCalendarDay (dateRange.ts),
// which keeps date-only values as-is. "Today" is the user's local date.
// The month grid is built in UTC so its day arithmetic never depends on the
// machine's timezone.

import { toCalendarDay } from "../../../../components/ui/dateRange";
import { isAuditOverdue } from "./dealer-cycle.logic.ts";
import {
	assertNever,
	isAwaitingApprovalStatus,
	isClarificationStatus,
	isReportAvailableStatus,
	isReviewOpenStatus,
	isTerminalAuditStatus,
} from "./dealer-audit.status.ts";
import type { AuditTrackerSummary } from "../types/dealer-cycle.types.ts";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import type {
	DashboardTone,
	ScoreBandKey,
	StatusMixKey,
} from "../content/admin-dashboard.content.ts";

const DAY_MS = 86_400_000;

/** Due-date window for "Upcoming audits" (today through +N days). */
export const UPCOMING_WINDOW_DAYS = 30;

/**
 * A draft (not started) audit counts as needing action when it is due
 * today or within this many days, so the admin can nudge the dealer.
 */
export const DRAFT_DUE_SOON_DAYS = 3;

// ── Day keys ──────────────────────────────────────────────────────────

/** The user's local calendar date as "YYYY-MM-DD". */
export const localDayKey = (date: Date): string => {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
};

/** Calendar day of a day-number from toCalendarDay, as "YYYY-MM-DD". */
const keyFromDayNumber = (day: number): string =>
	new Date(day).toISOString().slice(0, 10);

/** "YYYY-MM-DD" for a due date, or null when there is none / it is invalid. */
export const dueDayKey = (dueAt: string | null): string | null => {
	const day = toCalendarDay(dueAt);
	return day === null ? null : keyFromDayNumber(day);
};

/** Moves a "YYYY-MM-DD" key by whole days. Pure UTC arithmetic. */
export const shiftDayKey = (key: string, days: number): string =>
	keyFromDayNumber(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS);

// ── Tone ──────────────────────────────────────────────────────────────

/**
 * Overdue wins over everything else. Otherwise the status decides. Every
 * status is handled, so adding one to DealerAuditStatus is a compile error
 * until it gets a tone here.
 */
export const getStatusTone = (
	item: Pick<DealerAuditListItem, "status" | "dueAt">,
	now: Date = new Date(),
): DashboardTone => {
	if (isAuditOverdue(item, now)) return "overdue";

	switch (item.status) {
		case "DRAFT":
			return "notStarted";
		case "IN_PROGRESS":
			return "inProgress";
		case "SUBMITTED":
		case "UNDER_REVIEW":
		case "RESUBMITTED":
		case "PENDING_APPROVAL":
			return "review";
		case "CLARIFICATION_REQUIRED":
		case "RECTIFICATION_IN_PROGRESS":
			return "clarification";
		case "APPROVED":
		case "IMPROVEMENT_REQUIRED":
		case "CLOSED":
			return "completed";
		case "EXPIRED":
			return "overdue";
		case "REJECTED":
		case "CANCELLED":
			return "neutral";
		default:
			return assertNever(item.status);
	}
};

/** Chart and chip colours. SVG needs hex, so these are not design tokens. */
export const TONE_HEX: Record<DashboardTone, string> = {
	notStarted: "#1d4ed8",
	inProgress: "#ea580c",
	review: "#b45309",
	clarification: "#64748b",
	completed: "#15803d",
	overdue: "#dc2626",
	neutral: "#94a3b8",
};

export const STATUS_MIX_HEX: Record<StatusMixKey, string> = {
	notStarted: "#1d4ed8",
	inProgress: "#ea580c",
	awaitingReview: "#b45309",
	clarification: "#64748b",
	awaitingApproval: "#7c3aed",
	closed: "#15803d",
	other: "#cbd5e1",
};
/** Grey arc for audits with no final score yet. */
export const UNSCORED_HEX = "#cbd5e1";
export const SCORE_BAND_HEX: Record<ScoreBandKey, string> = {
	excellent: "#15803d",
	good: "#1d4ed8",
	fair: "#ea580c",
	poor: "#dc2626",
};

// ── Calendar grid ─────────────────────────────────────────────────────

export interface CalendarDay {
	/** "YYYY-MM-DD" */
	key: string;
	dayOfMonth: number;
	inMonth: boolean;
	isToday: boolean;
}

/**
 * Monday-first weeks covering `month` (0-based). The first and last weeks
 * are padded with days from the neighbouring months. A week with no day in
 * the month is dropped. For December 2026 this gives 5 weeks, from Mon 30 Nov
 * to Sun 3 Jan.
 */
export const buildMonthWeeks = (
	year: number,
	month: number,
	todayKey: string,
): CalendarDay[][] => {
	const firstOfMonth = Date.UTC(year, month, 1);
	const lastOfMonth = Date.UTC(year, month + 1, 0);
	const mondayOffset = (weekday: number): number => (weekday + 6) % 7;

	const gridStart =
		firstOfMonth - mondayOffset(new Date(firstOfMonth).getUTCDay()) * DAY_MS;
	const gridEnd =
		lastOfMonth +
		(6 - mondayOffset(new Date(lastOfMonth).getUTCDay())) * DAY_MS;

	const weeks: CalendarDay[][] = [];
	for (
		let weekStart = gridStart;
		weekStart <= gridEnd;
		weekStart += 7 * DAY_MS
	) {
		const week: CalendarDay[] = [];
		for (let offset = 0; offset < 7; offset += 1) {
			const dayNumber = weekStart + offset * DAY_MS;
			const date = new Date(dayNumber);
			const key = keyFromDayNumber(dayNumber);
			week.push({
				key,
				dayOfMonth: date.getUTCDate(),
				inMonth: date.getUTCMonth() === month,
				isToday: key === todayKey,
			});
		}
		if (week.some((day) => day.inMonth)) weeks.push(week);
	}
	return weeks;
};

/** "December 2026" for the calendar heading. */
export const formatMonthTitle = (year: number, month: number): string =>
	new Date(Date.UTC(year, month, 1)).toLocaleDateString("en-IN", {
		month: "long",
		year: "numeric",
		timeZone: "UTC",
	});

/** Audits grouped by their due calendar day. Undated audits are skipped. */
export const groupByDueDay = (
	items: readonly DealerAuditListItem[],
): Map<string, DealerAuditListItem[]> => {
	const groups = new Map<string, DealerAuditListItem[]>();
	for (const item of items) {
		const key = dueDayKey(item.dueAt);
		if (!key) continue;
		const bucket = groups.get(key);
		if (bucket) bucket.push(item);
		else groups.set(key, [item]);
	}
	return groups;
};

// ── Lists ─────────────────────────────────────────────────────────────

/** Sorts by due day, then by the full due instant. Undated audits go last. */
const compareDue = (a: DealerAuditListItem, b: DealerAuditListItem): number => {
	const aDay = dueDayKey(a.dueAt);
	const bDay = dueDayKey(b.dueAt);
	if (aDay === null || bDay === null) {
		if (aDay === bDay) return 0;
		return aDay === null ? 1 : -1;
	}
	if (aDay !== bDay) return aDay < bDay ? -1 : 1;
	return (toCalendarDay(a.dueAt) ?? 0) - (toCalendarDay(b.dueAt) ?? 0);
};

/**
 * Audits still open and due from today through +UPCOMING_WINDOW_DAYS,
 * soonest first. Terminal audits and anything already past due are left out.
 */
export const getUpcomingAudits = (
	items: readonly DealerAuditListItem[],
	now: Date = new Date(),
): DealerAuditListItem[] => {
	const today = localDayKey(now);
	const horizon = shiftDayKey(today, UPCOMING_WINDOW_DAYS);

	return items
		.filter((item) => {
			if (isTerminalAuditStatus(item.status)) return false;
			const key = dueDayKey(item.dueAt);
			return key !== null && key >= today && key <= horizon;
		})
		.sort(compareDue);
};

/**
 * Audits that someone has to act on, in this order:
 *  0. Overdue
 *  1. Under review with no reviewer assigned (admin assigns one)
 *  2. Awaiting approval
 *  3. Dealer clarification (dealer must respond)
 *  4. Under review with a reviewer (reviewer decides)
 *  5. Not started, due today or within DRAFT_DUE_SOON_DAYS (admin nudges dealer)
 * Within a rank, earliest due date first.
 */
export const getNeedsAction = (
	items: readonly DealerAuditListItem[],
	now: Date = new Date(),
): DealerAuditListItem[] => {
	const today = localDayKey(now);
	const draftHorizon = shiftDayKey(today, DRAFT_DUE_SOON_DAYS);

	const isDraftDueSoon = (item: DealerAuditListItem): boolean => {
		if (item.status !== "DRAFT") return false;
		const key = dueDayKey(item.dueAt);
		return key !== null && key >= today && key <= draftHorizon;
	};

	const rankOf = (item: DealerAuditListItem): number | null => {
		if (isAuditOverdue(item, now)) return 0;
		if (isReviewOpenStatus(item.status) && !item.assignedReviewer) return 1;
		if (isAwaitingApprovalStatus(item.status)) return 2;
		if (isClarificationStatus(item.status)) return 3;
		if (isReviewOpenStatus(item.status)) return 4;
		if (isDraftDueSoon(item)) return 5;
		return null;
	};

	return items
		.flatMap((item) => {
			const rank = rankOf(item);
			return rank === null ? [] : [{ item, rank }];
		})
		.sort((a, b) => a.rank - b.rank || compareDue(a.item, b.item))
		.map((entry) => entry.item);
};

// ── Reviewer load ─────────────────────────────────────────────────────

export interface ReviewerLoadEntry {
	id: string;
	name: string;
	/** Audits not yet in a terminal status. */
	open: number;
	/** Of those, audits with the reviewer right now. */
	inReview: number;
	overdue: number;
}

export interface ReviewerLoad {
	/** Busiest first, then by name. */
	reviewers: ReviewerLoadEntry[];
	/** Open audits with no reviewer assigned. */
	unassigned: number;
}

/**
 * Open audits per assigned reviewer. Built from the audit list, so it needs
 * no extra request. Reviewers with no open audits are not listed.
 */
export const getReviewerLoad = (
	items: readonly DealerAuditListItem[],
	now: Date = new Date(),
): ReviewerLoad => {
	const byId = new Map<string, ReviewerLoadEntry>();
	let unassigned = 0;

	for (const item of items) {
		if (isTerminalAuditStatus(item.status)) continue;

		const reviewer = item.assignedReviewer;
		if (!reviewer) {
			unassigned += 1;
			continue;
		}

		const entry = byId.get(reviewer.id) ?? {
			id: reviewer.id,
			name: reviewer.name,
			open: 0,
			inReview: 0,
			overdue: 0,
		};
		entry.open += 1;
		if (isReviewOpenStatus(item.status)) entry.inReview += 1;
		if (isAuditOverdue(item, now)) entry.overdue += 1;
		byId.set(reviewer.id, entry);
	}

	const reviewers = [...byId.values()].sort(
		(a, b) => b.open - a.open || a.name.localeCompare(b.name),
	);
	return { reviewers, unassigned };
};

// ── Due urgency ───────────────────────────────────────────────────────

/** Needs-action rows due in fewer than this many days get a warning tint. */
export const DUE_WARNING_DAYS = 3;

export type DueUrgency = "overdue" | "soon";

/** Whole calendar days from today to the due day. Negative when past due. */
export const getDaysUntilDue = (
	dueAt: string | null,
	now: Date = new Date(),
): number | null => {
	const key = dueDayKey(dueAt);
	if (key === null) return null;
	const today = localDayKey(now);
	return Math.round(
		(Date.parse(`${key}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
			DAY_MS,
	);
};

/**
 * "overdue" when past due, "soon" when due in fewer than DUE_WARNING_DAYS
 * days (today included), otherwise null.
 */
export const getDueUrgency = (
	item: Pick<DealerAuditListItem, "status" | "dueAt">,
	now: Date = new Date(),
): DueUrgency | null => {
	if (isAuditOverdue(item, now)) return "overdue";
	const days = getDaysUntilDue(item.dueAt, now);
	return days !== null && days <= DUE_WARNING_DAYS ? "soon" : null;
};
// ── Dashboard panel (metric cards) ────────────────────────────────────

export type DashboardPanel = "upcoming" | "pending" | "completed" | "overdue";
export type PanelSort = "due" | "dealer" | "reviewer";

const isPendingStatus = (status: DealerAuditListItem["status"]): boolean =>
	isReviewOpenStatus(status) ||
	isClarificationStatus(status) ||
	isAwaitingApprovalStatus(status);

/**
 * The audits behind one metric card. Upcoming and overdue are soonest due
 * first, pending is soonest due first, completed is most recently updated first.
 */
export const getPanelAudits = (
	items: readonly DealerAuditListItem[],
	panel: DashboardPanel,
	now: Date = new Date(),
): DealerAuditListItem[] => {
	switch (panel) {
		case "upcoming":
			return getUpcomingAudits(items, now);
		case "pending":
			return items
				.filter((item) => isPendingStatus(item.status))
				.sort(compareDue);
		case "completed":
			return items
				.filter((item) => isReportAvailableStatus(item.status))
				.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
		case "overdue":
			return items.filter((item) => isAuditOverdue(item, now)).sort(compareDue);
		default:
			return assertNever(panel);
	}
};

/** Case-insensitive match on dealer, code, location, audit number or reviewer. */
export const searchAudits = (
	items: readonly DealerAuditListItem[],
	query: string,
): DealerAuditListItem[] => {
	const needle = query.trim().toLowerCase();
	if (!needle) return [...items];
	return items.filter((item) =>
		[
			item.dealerName,
			item.dealerCode,
			item.location,
			item.auditNumber,
			item.assignedReviewer?.name,
		].some((value) => value?.toLowerCase().includes(needle)),
	);
};

/** "due" keeps the order from getPanelAudits. Unassigned reviewers sort first. */
export const sortAudits = (
	items: readonly DealerAuditListItem[],
	sort: PanelSort,
): DealerAuditListItem[] => {
	if (sort === "due") return [...items];
	if (sort === "dealer") {
		return [...items].sort((a, b) => a.dealerName.localeCompare(b.dealerName));
	}
	return [...items].sort((a, b) =>
		(a.assignedReviewer?.name ?? "").localeCompare(
			b.assignedReviewer?.name ?? "",
		),
	);
};

// ── Row primary action ────────────────────────────────────────────────

export type RowPrimaryAction =
	| "ASSIGN_REVIEWER"
	| "CHANGE_REVIEWER"
	| "REMIND"
	| "OPEN";

/**
 * The one button on a row. Order: no reviewer → assign; overdue and under
 * review → change reviewer; dealer must act (overdue, clarification or not
 * started) → remind; otherwise open. `canRemind` is the caller's permission
 * plus canRemindAudit.
 */
export const getRowPrimaryAction = (
	item: Pick<DealerAuditListItem, "status" | "dueAt" | "assignedReviewer">,
	canRemind: boolean,
	now: Date = new Date(),
): RowPrimaryAction => {
	if (isTerminalAuditStatus(item.status)) return "OPEN";
	if (!item.assignedReviewer) return "ASSIGN_REVIEWER";
	const overdue = isAuditOverdue(item, now);
	if (overdue && isReviewOpenStatus(item.status)) return "CHANGE_REVIEWER";
	if (
		canRemind &&
		(overdue || isClarificationStatus(item.status) || item.status === "DRAFT")
	) {
		return "REMIND";
	}
	return "OPEN";
};
// ── Summary-derived ───────────────────────────────────────────────────

export interface StatusMixEntry {
	key: StatusMixKey;
	value: number;
}

/**
 * Slices of the status donut, taken from the server summary. "Other" is the
 * total minus the named slices, so the slices always add up to the total.
 */
export const buildStatusMix = (
	summary: AuditTrackerSummary,
): StatusMixEntry[] => {
	const named =
		summary.notStarted +
		summary.inProgress +
		summary.awaitingReview +
		summary.clarification +
		summary.awaitingApproval +
		summary.closed;

	return [
		{ key: "notStarted", value: summary.notStarted },
		{ key: "inProgress", value: summary.inProgress },
		{ key: "awaitingReview", value: summary.awaitingReview },
		{ key: "clarification", value: summary.clarification },
		{ key: "awaitingApproval", value: summary.awaitingApproval },
		{ key: "closed", value: summary.closed },
		{ key: "other", value: Math.max(0, summary.total - named) },
	];
};

// ── Score bands ───────────────────────────────────────────────────────

/** final / max as a percentage. Null unless the audit is scored. */
export const getScorePercent = (
	item: Pick<DealerAuditListItem, "finalScore" | "maxScore">,
): number | null =>
	item.finalScore !== null && item.maxScore > 0
		? // Multiply before dividing so boundary scores land exactly.
			(item.finalScore * 100) / item.maxScore
		: null;

export const getScoreBand = (percent: number): ScoreBandKey => {
	if (percent >= 90) return "excellent";
	if (percent >= 75) return "good";
	if (percent >= 60) return "fair";
	return "poor";
};

export interface ScoreBandEntry {
	key: ScoreBandKey;
	count: number;
}

/** Counts scored audits in each band. Unscored audits are not counted. */
export const buildScoreBands = (
	items: readonly DealerAuditListItem[],
): ScoreBandEntry[] => {
	const counts: Record<ScoreBandKey, number> = {
		excellent: 0,
		good: 0,
		fair: 0,
		poor: 0,
	};
	for (const item of items) {
		const percent = getScorePercent(item);
		if (percent !== null) counts[getScoreBand(percent)] += 1;
	}
	return [
		{ key: "excellent", count: counts.excellent },
		{ key: "good", count: counts.good },
		{ key: "fair", count: counts.fair },
		{ key: "poor", count: counts.poor },
	];
};

/** Audits with no final score yet. Shown as the grey arc in the score donut. */
export const countUnscoredAudits = (
	items: readonly DealerAuditListItem[],
): number => items.filter((item) => getScorePercent(item) === null).length;
