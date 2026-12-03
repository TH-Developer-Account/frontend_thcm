// modules/audit/dealerAudit/components/AuditStatusBadge.tsx
//
// Dealer Audit status on the shared Badge. The label and badge variant for
// each status live in dealer-audit.status.ts; the Badge owns the look.

import { Badge } from "../../../../components/common/Badge";
import DueDateLabel from "../../shared/execution/components/DueDateLabel";
import { computeSlaState, getCalendarDaysUntil } from "../dealer-audit.sla";
import {
	getAuditStatusBadgeVariant,
	getAuditStatusLabel,
} from "../dealer-audit.status";
import type { DealerAuditStatus } from "../dealer-audit.types";

interface AuditStatusBadgeProps {
	status: DealerAuditStatus;
}

export default function AuditStatusBadge({ status }: AuditStatusBadgeProps) {
	return (
		<Badge
			text={getAuditStatusLabel(status)}
			variant={getAuditStatusBadgeVariant(status)}
			withIcon
		/>
	);
}

interface AuditDueLabelProps {
	status: DealerAuditStatus;
	dueAt: string | null;
}

export function AuditDueLabel({ status, dueAt }: AuditDueLabelProps) {
	const now = new Date();
	return (
		<DueDateLabel
			dueAt={dueAt}
			slaState={computeSlaState(status, dueAt, now)}
			daysUntilDue={getCalendarDaysUntil(dueAt, now)}
		/>
	);
}
