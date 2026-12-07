// modules/audit/dealerAudit/cycle/components/AuditSummaryCard.tsx
//
// One audit as a card, built phone-first (320px up to 767px) and reused on
// wider screens. Reading order: status and deadline, then the period and dealer,
// progress, and ONE full-width primary button. Presentational: the page decides
// the button label and what it does. Props are unchanged, so callers need no edits.

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import Button from "../../../../components/common/Button";
import { formatPercent } from "../../shared/execution/audit-execution.format.ts";
import AuditStatusBadge, {
	AuditDueLabel,
} from "./AuditStatusBadge";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import {
	dealerCycleContent,
	formatCycleMessage,
} from "../content/dealer-cycle.content.ts";

export interface AuditCardAction {
	label: string;
	onClick: () => void;
	Icon?: LucideIcon;
	disabled?: boolean;
	IconPosition?: "left" | "right";
}

interface AuditSummaryCardProps {
	audit: DealerAuditListItem;
	progressBy?: "dealer" | "reviewer";
	primaryAction?: AuditCardAction;
	/** Extra info under the progress (e.g. "Reviewer asked for changes"). */
	note?: ReactNode;
	/** Secondary controls (menu, link). */
	secondary?: ReactNode;
	showScore?: boolean;
	showReviewer?: boolean;
}

export const getAuditProgress = (
	audit: DealerAuditListItem,
	progressBy: "dealer" | "reviewer" = "dealer",
): { percent: number; label: string } => {
	const reviewing =
		progressBy === "reviewer"
			? audit.reviewedItems != null
			: audit.status === "UNDER_REVIEW" && audit.reviewedItems != null;
	const done = reviewing ? (audit.reviewedItems ?? 0) : audit.completedItems;
	const total = audit.totalItems;
	const label = formatCycleMessage(dealerCycleContent.myAudits.progress, {
		done,
		total,
	});
	return {
		percent: total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0,
		label: reviewing ? `${label} (reviewed)` : label,
	};
};

export default function AuditSummaryCard({
	audit,
	primaryAction,
	note,
	secondary,
	showScore = true,
	showReviewer = false,
	progressBy = "dealer",
}: AuditSummaryCardProps) {
	const { percent, label: progressLabel } = getAuditProgress(audit, progressBy);
	const score = audit.finalScore ?? audit.selfScore;
	const scorePercent =
		score !== null && audit.maxScore > 0
			? Math.round((score / audit.maxScore) * 1000) / 10
			: null;
	const place = [audit.dealerCode, audit.location].filter(Boolean).join(" · ");

	return (
		<article className="flex h-full flex-col gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm">
			{/* 1. Status and deadline: what a dealer scans for first. Wraps at 320px. */}
			<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line pb-3">
				<AuditStatusBadge status={audit.status} />
				<AuditDueLabel status={audit.status} dueAt={audit.dueAt} />
			</div>

			{/* 2. Period, dealer and reference */}
			<header className="min-w-0">
				<p className="text-xs font-medium uppercase tracking-wide text-fg-secondary">
					{formatPeriodLabel(audit.period)}
				</p>
				<h3 className="mt-0.5 break-words text-lg font-semibold leading-snug text-fg">
					{audit.dealerName}
				</h3>
				<p className="break-words text-xs text-fg-secondary">
					{[place, audit.auditNumber].filter(Boolean).join(" · ")}
				</p>
				{showReviewer && audit.assignedReviewer ? (
					<p className="mt-1 break-words text-xs text-fg-secondary">
						{audit.assignedReviewer.name}
					</p>
				) : null}
			</header>

			{/* 3. Progress and score */}
			<div>
				<div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-fg-secondary">
					<span>{progressLabel}</span>
					<span className="font-medium tabular-nums text-fg">{percent}%</span>
				</div>
				<div
					className="h-2 overflow-hidden rounded-full bg-line"
					role="progressbar"
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={percent}
					aria-label={progressLabel}
				>
					<div className="h-full bg-accent" style={{ width: `${percent}%` }} />
				</div>
				{showScore && score !== null ? (
					<p className="mt-2 text-sm tabular-nums">
						<span className="text-lg font-semibold text-fg">{score}</span>
						<span className="text-fg-secondary">/{audit.maxScore}</span>
						{scorePercent !== null ? (
							<span className="ml-2 text-xs font-medium text-fg-secondary">
								{formatPercent(scorePercent)}
							</span>
						) : null}
					</p>
				) : null}
			</div>

			{note ? <div className="text-sm">{note}</div> : null}

			{/* 4. One full-width primary button. Secondary drops below it on phones. */}
			<footer className="mt-auto flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
				{primaryAction ? (
					<div className="min-w-0 sm:flex-1">
						<Button
							type="button"
							text={primaryAction.label}
							Icon={primaryAction.Icon}
							iconPosition={primaryAction.IconPosition}
							appearance="standard"
							variant="brand"
							size="lg"
							fullWidth
							disabled={primaryAction.disabled}
							onClick={primaryAction.onClick}
						/>
					</div>
				) : null}
				{secondary ? (
					<div className="flex justify-center sm:justify-end">{secondary}</div>
				) : null}
			</footer>
		</article>
	);
}
