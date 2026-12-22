// modules/audit/factoryAudit/components/FactoryAuditProgressList.tsx
//
// Per-auditor status row for the Reviewer instance-detail page: who's
// scoring, how far they've gotten, whether they've submitted. Read-only —
// purely a display of FactoryAuditRoundProgressRow[], no actions of its
// own (finalize/flag/submit live on the page, scoped to the whole
// instance rather than one auditor's row).

import Card from "../../../../components/common/Card";
import { Badge } from "../../../../components/common/Badge";
import type { FactoryAuditRoundProgressRow } from "../types/factory-review.types.ts";

export default function FactoryAuditProgressList({
  rows,
}: {
  rows: FactoryAuditRoundProgressRow[];
}) {
  return (
    <div className="flex flex-col gap-2">
      {rows.map((row) => (
        <Card key={row.assignmentId} variant="outlined" padding="compact">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <p className="text-body-sm font-medium text-(--color-text-primary)">
                {row.auditorName}
              </p>
              <p className="text-body-xs text-(--color-text-secondary)">
                {row.role} · {row.scoredCount} of {row.totalCheckpoints} scored
              </p>
            </div>
            {/* row.status is the raw AuditAssignment.status enum
                ("ASSIGNED"/"SUBMITTED"/"REASSIGNED") — passed through as
                Badge's `status` prop so tone/label come from the central
                status map (components/common/status.ts), same as every
                other status badge in this codebase, rather than this
                component inventing its own tone mapping. */}
            <Badge status={row.status} size="sm" />
          </div>
        </Card>
      ))}
    </div>
  );
}
