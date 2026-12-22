// modules/audit/factoryAudit/components/FactoryAuditScoreComparisonTable.tsx
//
// Checkpoint rows × auditor columns — the Reviewer's side-by-side view of
// every auditor's current score for every checkpoint in scope, plus (once
// finalized) each checkpoint's computed final score and flag state.
//
// Hand-rolled <table>, not SimpleViewTable: SimpleViewTable's columns are
// a static, module-level array (see factory-instance-table.columns.tsx),
// but this table's auditor columns vary per instance (however many
// auditors are assigned) — a shape SimpleViewTable's typed-columns
// convention isn't built for. A plain table is the simplest thing that
// actually fits (KISS), not a sign this should become a second
// data-table abstraction.
//
// Flagging asks for a remark, so it reuses the app's existing generic
// ReasonActionModal (components/ui/ReasonActionModal.tsx) with a new
// "flag-factory-checkpoint" mode (utils/constant.ts) rather than building
// a bespoke remark dialog — one remark-collecting modal for the whole
// app, not a second one for this module. Unflagging removes the
// annotation outright (no remark to collect), so it's a direct action.

import { useState } from "react";
import { Flag, FlagOff } from "lucide-react";

import Button from "../../../../components/common/Button";
import { Badge } from "../../../../components/common/Badge";
import { ReasonActionModal } from "../../../../components/ui/ReasonActionModal";
import type { FactoryAuditComparisonRow } from "../types/factory-review.types.ts";

type AuditorColumn = { assignmentId: string; auditorName: string };

export default function FactoryAuditScoreComparisonTable({
  rows,
  auditors,
  isFinalized,
  canReview,
  onFlag,
  onUnflag,
  isFlagging,
  isUnflagging,
}: {
  rows: FactoryAuditComparisonRow[];
  auditors: AuditorColumn[];
  isFinalized: boolean;
  canReview: boolean;
  onFlag: (checkpointId: string, remark: string) => Promise<boolean>;
  onUnflag: (checkpointId: string) => Promise<boolean>;
  isFlagging: boolean;
  isUnflagging: boolean;
}) {
  const [flaggingCheckpointId, setFlaggingCheckpointId] = useState<
    string | null
  >(null);

  const scoreByAssignment = (
    row: FactoryAuditComparisonRow,
    assignmentId: string,
  ) => {
    const entry = row.auditorScores.find(
      (s) => s.assignmentId === assignmentId,
    );
    if (!entry) return "—";
    if (entry.isNotApplicable) return "N/A";
    return entry.score ?? "—";
  };

  return (
    <>
      <div className="overflow-x-auto rounded-xl border border-line-strong">
        <table className="w-full text-left text-body-sm">
          <thead>
            <tr className="border-b border-line-strong bg-surface">
              <th className="px-3 py-2 font-medium text-(--color-text-secondary)">
                Checkpoint
              </th>
              {auditors.map((auditor) => (
                <th
                  key={auditor.assignmentId}
                  className="px-3 py-2 font-medium text-(--color-text-secondary)"
                >
                  {auditor.auditorName}
                </th>
              ))}
              <th className="px-3 py-2 font-medium text-(--color-text-secondary)">
                Final score
              </th>
              {canReview && isFinalized ? (
                <th className="px-3 py-2 font-medium text-(--color-text-secondary)">
                  Flag
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.checkpointId}
                className="border-b border-line-strong last:border-b-0"
              >
                <td className="px-3 py-2">
                  <p className="font-medium text-(--color-text-primary)">
                    {row.label}
                  </p>
                  <p className="text-body-xs text-(--color-text-secondary)">
                    {row.sectionName}
                  </p>
                  {row.reviewerFlaggedForImprovement ? (
                    <Badge
                      variant="warning"
                      size="sm"
                      text="Flagged for improvement"
                      className="mt-1"
                    />
                  ) : null}
                </td>
                {auditors.map((auditor) => (
                  <td key={auditor.assignmentId} className="px-3 py-2">
                    {scoreByAssignment(row, auditor.assignmentId)}
                  </td>
                ))}
                <td className="px-3 py-2 font-medium">
                  {row.finalizedScore ?? "—"}
                </td>
                {canReview && isFinalized ? (
                  <td className="px-3 py-2">
                    {row.reviewerFlaggedForImprovement ? (
                      <Button
                        type="button"
                        appearance="icon"
                        variant="outline"
                        size="sm"
                        Icon={FlagOff}
                        aria-label="Unflag checkpoint"
                        disabled={isUnflagging}
                        onClick={() => void onUnflag(row.checkpointId)}
                      />
                    ) : (
                      <Button
                        type="button"
                        appearance="icon"
                        variant="outline"
                        size="sm"
                        Icon={Flag}
                        aria-label="Flag checkpoint for improvement"
                        disabled={isFlagging}
                        onClick={() =>
                          setFlaggingCheckpointId(row.checkpointId)
                        }
                      />
                    )}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ReasonActionModal
        open={flaggingCheckpointId !== null}
        mode={flaggingCheckpointId ? "flag-factory-checkpoint" : null}
        loading={isFlagging}
        onClose={() => setFlaggingCheckpointId(null)}
        onConfirm={async (remark) => {
          if (!flaggingCheckpointId) return;
          const flagged = await onFlag(flaggingCheckpointId, remark);
          if (flagged) setFlaggingCheckpointId(null);
        }}
      />
    </>
  );
}
