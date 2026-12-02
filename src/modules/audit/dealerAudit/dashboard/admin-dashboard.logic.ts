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
import {
	isAuditOverdue,
} from "../cycle/dealer-cycle.logic";
import {
	assertNever,
	isAwaitingApprovalStatus,
	isClarificationStatus,
	isReviewOpenStatus,
	isTerminalAuditStatus,
} from "../dealer-audit.status";
import type { AuditTrackerSummary } from "../cycle/dealer-cycle.types";
import type { DealerAuditListItem } from "../dealer-audit.types";
import type {
	DashboardTone,
	ScoreBandKey,
	StatusMixKey,
} from "./admin-dashboard.content";

const DAY_MS = 86_400_000;

/** Due-date window for "Upcoming audits" (today through +N days). */
export const UPCOMING_WINDOW_DAYS = 30;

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
		firstOfMonth -
		mondayOffset(new Date(firstOfMonth).getUTCDay()) * DAY_MS;
	const gridEnd =
		lastOfMonth +
		(6 - mondayOffset(new Date(lastOfMonth).getUTCDay())) * DAY_MS;

	const weeks: CalendarDay[][] = [];
	for (let weekStart = gridStart; weekStart <= gridEnd; weekStart += 7 * DAY_MS) {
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
const compareDue = (
	a: DealerAuditListItem,
	b: DealerAuditListItem,
): number => {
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
 * Audits that someone has to act on: overdue, awaiting a reviewer, with the
 * dealer for clarification, or awaiting approval. Overdue comes first, then
 * by due date.
 */
export const getNeedsAction = (
	items: readonly DealerAuditListItem[],
	now: Date = new Date(),
): DealerAuditListItem[] => {
	const needsAction = (item: DealerAuditListItem): boolean =>
		isAuditOverdue(item, now) ||
		isClarificationStatus(item.status) ||
		isAwaitingApprovalStatus(item.status) ||
		isReviewOpenStatus(item.status);

	const rank = (item: DealerAuditListItem): number =>
		isAuditOverdue(item, now) ? 0 : 1;

	return items
		.filter(needsAction)
		.sort((a, b) => rank(a) - rank(b) || compareDue(a, b));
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
