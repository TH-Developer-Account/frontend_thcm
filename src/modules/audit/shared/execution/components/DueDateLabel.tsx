// modules/audit/shared/execution/components/DueDateLabel.tsx
//
// Due date with an overdue / due-soon cue. The module computes the SLA state
// from its own status rules and passes it in.

import { CalendarClock, TriangleAlert } from "lucide-react";

import {
	auditExecutionContent as content,
	formatAuditMessage as format,
} from "../audit-execution.content.ts";
import { formatAuditDate, formatDaysDistance } from "../audit-execution.format.ts";
import type { SlaState } from "../audit-execution.types.ts";

const text = content.due;

interface DueDateLabelProps {
	dueAt: string | null;
	slaState: SlaState;
	/** Whole days until the due date (negative = overdue). */
	daysUntilDue: number | null;
}

export default function DueDateLabel({
	dueAt,
	slaState,
	daysUntilDue,
}: DueDateLabelProps) {
	if (!dueAt) {
		return <span className="text-xs text-fg-muted">{text.notSet}</span>;
	}

	const dateLabel = formatAuditDate(dueAt);

	if (slaState === "OVERDUE" && daysUntilDue !== null) {
		return (
			<span className="inline-flex flex-col text-xs font-semibold text-danger-text">
				<span className="inline-flex items-center gap-1">
					<TriangleAlert className="size-3.5" aria-hidden="true" />
					{format(text.overdueBy, {
						distance: formatDaysDistance(daysUntilDue),
					})}
				</span>
				<span className="font-normal text-fg-muted">{dateLabel}</span>
			</span>
		);
	}

	if (slaState === "DUE_SOON" && daysUntilDue !== null) {
		return (
			<span className="inline-flex flex-col text-xs font-semibold text-caution-text">
				<span className="inline-flex items-center gap-1">
					<CalendarClock className="size-3.5" aria-hidden="true" />
					{daysUntilDue === 0
						? text.dueToday
						: format(text.dueIn, {
								distance: formatDaysDistance(daysUntilDue),
							})}
				</span>
				<span className="font-normal text-fg-muted">{dateLabel}</span>
			</span>
		);
	}

	return <span className="text-xs text-fg-secondary">{dateLabel}</span>;
}
