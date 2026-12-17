// modules/audit/dealerAudit/utils/role-dashboard.logic.ts
//
// Pure functions for the dealer, reviewer and approver dashboards. No React, no
// fetching. Rules shared by every role (upcoming window, search, sort, score
// bands) come from admin-dashboard.logic.ts. What differs by role lives here:
// which metric cards a role sees, which statuses count as pending or completed,
// the score trend, and where each row's one action goes.

import {
	APPROVER_QUEUE_STATUSES,
	getDealerPrimaryAction,
	IN_PROGRESS_STATUSES,
	isAuditOverdue,
	REVIEW_QUEUE_STATUSES,
	type DealerPrimaryActionKey,
} from "./dealer-cycle.logic.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import {
	assertNever,
	isReportAvailableStatus,
	isTerminalAuditStatus,
} from "./dealer-audit.status.ts";
import type {
	DealerAuditListItem,
	DealerAuditStatus,
} from "../types/dealer-audit.types.ts";
import {
	getScorePercent,
	getUpcomingAudits,
	type DashboardPanel,
} from "./admin-dashboard.logic.ts";
import { isPastDue } from "./dashboard-load.logic.ts";

export type DashboardRole = "DEALER" | "REVIEWER" | "APPROVER";

/** The admin panels plus "In progress", which only dealers and reviewers have. */
export type RolePanel = DashboardPanel | "inProgress";

/** Statuses the dealer still has to act on. */
const DEALER_OPEN_STATUSES: readonly DealerAuditStatus[] = [
	"DRAFT",
	"IN_PROGRESS",
	"CLARIFICATION_REQUIRED",
	"RECTIFICATION_IN_PROGRESS",
];

/** Statuses the reviewer still has to act on. */
const REVIEWER_OPEN_STATUSES: readonly DealerAuditStatus[] = [
	...REVIEW_QUEUE_STATUSES.TO_REVIEW,
	...REVIEW_QUEUE_STATUSES.IN_REVIEW,
];

/** Decisions the approver has already made. */
const APPROVER_DECIDED_STATUSES: readonly DealerAuditStatus[] = [
	"APPROVED",
	"IMPROVEMENT_REQUIRED",
	"CLOSED",
	"REJECTED",
];

const OPEN_STATUSES: Record<DashboardRole, readonly DealerAuditStatus[]> = {
	DEALER: DEALER_OPEN_STATUSES,
	REVIEWER: REVIEWER_OPEN_STATUSES,
	APPROVER: APPROVER_QUEUE_STATUSES,
};

const isCompleted: Record<DashboardRole, (status: DealerAuditStatus) => boolean> = {
	DEALER: (status) => isReportAvailableStatus(status),
	REVIEWER: (status) => REVIEW_QUEUE_STATUSES.COMPLETED.includes(status),
	APPROVER: (status) => APPROVER_DECIDED_STATUSES.includes(status),
};

/** Which metric cards each role sees, in display order. */
export const ROLE_PANELS: Record<DashboardRole, readonly RolePanel[]> = {
	DEALER: ["upcoming", "pending", "inProgress", "completed", "overdue"],
	REVIEWER: ["upcoming", "pending", "inProgress", "completed", "overdue"],
	APPROVER: ["upcoming", "pending", "completed", "overdue"],
};

/** Soonest due first. Undated audits go last. */
const byDueDate = (a: DealerAuditListItem, b: DealerAuditListItem): number => {
	const aDue = a.dueAt ? Date.parse(a.dueAt) : Number.MAX_SAFE_INTEGER;
	const bDue = b.dueAt ? Date.parse(b.dueAt) : Number.MAX_SAFE_INTEGER;
	return aDue - bDue;
};

/**
 * The audits behind one metric card, for the given role.
 *  upcoming:   open, due in the next 30 days, soonest first
 *  pending:    waiting on this user, soonest first
 *  inProgress: started and not yet decided, soonest first (dealer and reviewer)
 *  completed:  finished for this role, most recently updated first
 *  overdue:    past due and not closed, soonest first. Dealers use the dealer-side
 *              rule. Reviewers and approvers use any-stage past due.
 */
export const getRolePanelAudits = (
	role: DashboardRole,
	items: readonly DealerAuditListItem[],
	panel: RolePanel,
	now: Date = new Date(),
	/** True when answers for this audit are held on this device. */
	hasUnsent: (auditId: string) => boolean = () => false,
): DealerAuditListItem[] => {
	switch (panel) {
		case "upcoming":
			return getUpcomingAudits(items, now);
		case "inProgress": {
			const statuses: readonly DealerAuditStatus[] =
				role === "APPROVER" ? [] : IN_PROGRESS_STATUSES[role];
			return items
				.filter(
					(item) =>
						statuses.includes(item.status) ||
						(item.status === "DRAFT" && hasUnsent(item.id)),
				)
				.sort(byDueDate);
		}
		case "pending":
			return items
				.filter((item) => OPEN_STATUSES[role].includes(item.status))
				.sort(byDueDate);
		case "completed":
			return items
				.filter((item) => isCompleted[role](item.status))
				.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
		case "overdue":
			return items
				.filter((item) =>
					role === "DEALER"
						? isAuditOverdue(item, now)
						: isPastDue(item, now),
				)
				.sort(byDueDate);
		default:
			return assertNever(panel);
	}
};

// ── Counts for the metric cards ───────────────────────────────────────

/** Items the dealer still has to fill across their open audits. */
export const countPendingItems = (
	items: readonly DealerAuditListItem[],
): number =>
	items
		.filter((item) => DEALER_OPEN_STATUSES.includes(item.status))
		.reduce(
			(sum, item) => sum + Math.max(0, item.totalItems - item.completedItems),
			0,
		);

/** Reviewer questions the dealer has yet to answer. */
export const countOpenClarifications = (
	items: readonly DealerAuditListItem[],
): number =>
	items
		.filter((item) => !isTerminalAuditStatus(item.status))
		.reduce((sum, item) => sum + item.openClarificationCount, 0);

/** Audits the reviewer is checking right now. */
export const countInReview = (items: readonly DealerAuditListItem[]): number =>
	items.filter((item) => REVIEW_QUEUE_STATUSES.IN_REVIEW.includes(item.status))
		.length;

// ── Score trend (dealer) ──────────────────────────────────────────────

const round1 = (value: number): number => Math.round(value * 10) / 10;

const periodOrder = (item: DealerAuditListItem): number =>
	item.period.year * 10 + (item.period.quarter ?? 0);

export interface ScoreTrend {
	/** Scored audits, oldest period first. */
	scored: DealerAuditListItem[];
	/** Percent of the most recent scored audit. */
	latest: number | null;
	/** Latest minus the one before it, in points. */
	change: number | null;
}

export const getScoreTrend = (
	items: readonly DealerAuditListItem[],
): ScoreTrend => {
	const scored = items
		.filter((item) => getScorePercent(item) !== null)
		.sort((a, b) => periodOrder(a) - periodOrder(b));
	const percents = scored.map((item) => round1(getScorePercent(item) ?? 0));

	const latest = percents.length > 0 ? percents[percents.length - 1] : null;
	const previous = percents.length > 1 ? percents[percents.length - 2] : null;
	const change =
		latest !== null && previous !== null ? round1(latest - previous) : null;

	return { scored, latest, change };
};

// ── Row action: one button per audit ──────────────────────────────────

export interface RowAction<K extends string> {
	key: K;
	to: string;
}

const getDealerRoute = (key: DealerPrimaryActionKey, id: string): string => {
	switch (key) {
		case "submit":
			return DEALER_AUDIT_ROUTES.audits.submit(id);
		case "viewStatus":
			return DEALER_AUDIT_ROUTES.audits.status(id);
		case "viewReport":
			return DEALER_AUDIT_ROUTES.audits.report(id);
		default:
			// start, continue and fix all open the checklist.
			return DEALER_AUDIT_ROUTES.execution.checklist(id);
	}
};

export const getDealerRowAction = (
	audit: Pick<
		DealerAuditListItem,
		"id" | "status" | "completedItems" | "totalItems"
	>,
): RowAction<DealerPrimaryActionKey> => {
	const key = getDealerPrimaryAction(audit);
	return { key, to: getDealerRoute(key, audit.id) };
};

export type ReviewerActionKey = "start" | "continue" | "view";

/** Under review opens the checklist, "start" the detail, "view" the status. */
export const getReviewerRowAction = (
	audit: Pick<DealerAuditListItem, "id" | "status">,
): RowAction<ReviewerActionKey> => {
	if (audit.status === "UNDER_REVIEW") {
		return {
			key: "continue",
			to: DEALER_AUDIT_ROUTES.execution.checklist(audit.id),
		};
	}
	const key: ReviewerActionKey = REVIEW_QUEUE_STATUSES.TO_REVIEW.includes(
		audit.status,
	)
		? "start"
		: "view";
	return {
		key,
		to:
			key === "start"
				? DEALER_AUDIT_ROUTES.audits.detail(audit.id)
				: DEALER_AUDIT_ROUTES.audits.status(audit.id),
	};
};

export type ApproverActionKey = "decide" | "viewReport" | "view";

/** Awaiting approval opens the approval page. Decided audits open the report or status. */
export const getApproverRowAction = (
	audit: Pick<DealerAuditListItem, "id" | "status">,
): RowAction<ApproverActionKey> => {
	if (APPROVER_QUEUE_STATUSES.includes(audit.status)) {
		return { key: "decide", to: DEALER_AUDIT_ROUTES.audits.approval(audit.id) };
	}
	if (isReportAvailableStatus(audit.status)) {
		return {
			key: "viewReport",
			to: DEALER_AUDIT_ROUTES.audits.report(audit.id),
		};
	}
	return { key: "view", to: DEALER_AUDIT_ROUTES.audits.status(audit.id) };
};
