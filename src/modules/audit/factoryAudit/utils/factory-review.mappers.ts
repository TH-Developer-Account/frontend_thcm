// modules/audit/factoryAudit/utils/factory-review.mappers.ts
//
// The only file that knows both the reviewer-surface raw response shapes
// (factory-review.types.ts's Response types) and the template's own
// checklist tree (factory-template.types.ts) — the comparison endpoint
// returns checkpointId only (see FactoryAuditComparisonRowResponse's own
// comment), so joining it against a label/section for display is this
// file's single responsibility, same split factory-execution.mappers.ts
// already follows for the auditor-taking screens.

import type {
  FactoryChecklistCheckpoint,
  FactoryChecklistTemplate,
} from "../types/factory-template.types.ts";
import type {
  FactoryAuditCheckpointResultResponse,
  FactoryAuditComparisonRow,
  FactoryAuditComparisonRowResponse,
  FactoryAuditInstanceDetail,
  FactoryAuditInstanceDetailResponse,
  FactoryAuditRoundProgressResponse,
  FactoryAuditRoundProgressRow,
} from "../types/factory-review.types.ts";

/** `{first_name, last_name}` → one display name — used for both the
 * progress list's auditor and the comparison table's per-score auditor,
 * so the concatenation rule lives in exactly one place. */
const formatAuditorName = (auditor: {
  first_name: string;
  last_name: string;
}): string => `${auditor.first_name} ${auditor.last_name}`.trim();

export const mapRoundProgressResponse = (
  row: FactoryAuditRoundProgressResponse,
): FactoryAuditRoundProgressRow => ({
  assignmentId: row.assignmentId,
  auditorId: row.auditorId,
  auditorName: formatAuditorName(row.auditor),
  role: row.role,
  status: row.status,
  scoredCount: row.scoredCount,
  totalCheckpoints: row.totalCheckpoints,
});

type CheckpointLookupEntry = {
  sectionName: string;
  checkpoint: FactoryChecklistCheckpoint;
};

const buildCheckpointLookup = (
  template: FactoryChecklistTemplate,
): Map<string, CheckpointLookupEntry> => {
  const lookup = new Map<string, CheckpointLookupEntry>();
  for (const section of template.sections) {
    for (const checkpoint of section.checkpoints) {
      lookup.set(checkpoint.id, { sectionName: section.name, checkpoint });
    }
  }
  return lookup;
};

/**
 * Joins the comparison endpoint's rows (checkpointId + per-auditor scores)
 * against the template's checklist tree (for label/section) and the
 * finalize endpoint's frozen results (for a post-finalize score and any
 * reviewer flag) into one display-ready row per checkpoint.
 *
 * `results` is empty before finalize — finalizedScore/
 * reviewerFlaggedForImprovement simply stay at their pre-finalize
 * defaults (null/false) in that case, which is the correct "not finalized
 * yet" state for the table to render.
 */
export const mapComparisonRows = (
  comparison: FactoryAuditComparisonRowResponse[],
  template: FactoryChecklistTemplate,
  results: FactoryAuditCheckpointResultResponse[],
): FactoryAuditComparisonRow[] => {
  const checkpointLookup = buildCheckpointLookup(template);
  const resultByCheckpoint = new Map(
    results.map((result) => [result.checkpointId, result]),
  );

  return comparison.map((row) => {
    const entry = checkpointLookup.get(row.checkpointId);
    const result = resultByCheckpoint.get(row.checkpointId) ?? null;

    return {
      checkpointId: row.checkpointId,
      // entry should always be found (the comparison scope is derived from
      // this same template server-side — see resolveInstanceCheckpointScope
      // in factoryAudit.services.ts) — the fallback is defensive only, so a
      // stale template reference never crashes the table.
      sectionName: entry?.sectionName ?? "—",
      label: entry?.checkpoint.label ?? "Unknown checkpoint",
      checkPoint: entry?.checkpoint.checkPoint ?? "",
      auditorScores: row.auditorScores.map((score) => ({
        assignmentId: score.assignmentId,
        auditorName: formatAuditorName(score.auditor),
        role: score.role,
        score: score.score,
        isNotApplicable: score.isNotApplicable,
        remark: score.remark,
      })),
      finalizedScore: result?.score ?? null,
      reviewerFlaggedForImprovement:
        result?.reviewerFlaggedForImprovement ?? false,
      reviewerRemark: result?.reviewerRemark ?? null,
    };
  });
};

export const mapInstanceDetailResponse = (
  response: FactoryAuditInstanceDetailResponse,
): FactoryAuditInstanceDetail => ({
  id: response.id,
  vendorName: response.vendor.name,
  vendorCode: response.vendor.code,
  templateName: response.template.name,
  templateId: response.templateId,
  evaluationState: response.evaluationState,
  createdAt: response.createdAt,
  isFinalized: response.results.length > 0,
  // Passed through as-is for mapComparisonRows' join (see its own doc
  // comment) — this mapper only derives isFinalized from it, it doesn't
  // own re-shaping the per-checkpoint results themselves.
  results: response.results,
  activeWorkflow: response.activeWorkflow,
});
