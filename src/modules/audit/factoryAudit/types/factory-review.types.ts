// modules/audit/factoryAudit/types/factory-review.types.ts
//
// Reviewer-surface contracts: progress, cross-auditor score comparison,
// finalize, flag/unflag, submit-for-approval, and the instance detail
// read these are all hung off. Confirmed directly against
// modules/factory-audit/factoryAudit.services.ts (getFactoryAuditRoundProgress,
// getFactoryAuditRoundScoreComparison, finalizeFactoryAuditRoundScoring,
// submitFactoryAuditForApproval, flagFactoryAuditCheckpointForImprovement,
// unflagFactoryAuditCheckpoint) and factoryAudit.routes.ts's route table —
// not guessed.
//
// Kept in its own file, separate from factory-execution.types.ts: that file
// is the auditor's own self-assessment contracts (SRP — one file per
// screen's data shape, same split dealer-audit.types.ts already uses
// between its own execution and review concerns).

import type { ApprovalStageLike } from "../../../workflows";
import type {
  FactoryAssignmentStatus,
  FactoryAuditResponseResponse,
} from "./factory-execution.types.ts";
import type {
  FactoryAuditInstance,
  FactoryEvaluationState,
  FactoryPartCategory,
} from "./factory-instance.types.ts";

// ── Raw API responses ───────────────────────────────────────────────────

/** One row of GET /factory-audit/instances/:id/progress. */
export interface FactoryAuditRoundProgressResponse {
  assignmentId: string;
  auditorId: string;
  auditor: { first_name: string; last_name: string };
  role: string;
  status: FactoryAssignmentStatus;
  scoredCount: number;
  totalCheckpoints: number;
}

export interface FactoryAuditComparisonAuditorScoreResponse {
  assignmentId: string;
  auditor: { first_name: string; last_name: string };
  role: string;
  score: number | null;
  isNotApplicable: boolean;
  remark: string | null;
  iteration: number;
}

/** One row of GET /factory-audit/instances/:id/comparison. */
export interface FactoryAuditComparisonRowResponse {
  checkpointId: string;
  auditorScores: FactoryAuditComparisonAuditorScoreResponse[];
}

/** One row of POST /factory-audit/instances/:id/finalize's response — an
 * AuditCheckpointResult. Fields confirmed directly against
 * finalizeFactoryAuditRoundScoring's create() call and
 * flagFactoryAuditCheckpointForImprovement/unflagFactoryAuditCheckpoint's
 * update() calls in factoryAudit.services.ts; no timestamp field is
 * declared here since nothing in this pass's UI reads one and its exact
 * name wasn't confirmed against the schema. */
export interface FactoryAuditCheckpointResultResponse {
  id: string;
  auditInstanceId: string;
  checkpointId: string;
  score: number | null;
  reviewerFlaggedForImprovement: boolean;
  reviewerRemark: string | null;
  reviewerId: string | null;
  reviewerRemarkedAt: string | null;
}

/** id/status/currentStage confirmed against schema.prisma's WorkflowInstance
 * model; stages' element shape is ApprovalStageLike, reused as-is from
 * modules/workflows rather than retyped here — ApprovalWorkflowSection
 * (also from modules/workflows) is what actually renders it. */
export type FactoryAuditActiveWorkflow = {
  id: string;
  status: string;
  currentStage: number;
  stages: ApprovalStageLike[];
} | null;

/** GET /factory-audit/instances/:id — getFactoryAuditInstanceById's
 * response, now carrying activeWorkflow (see factoryAudit.services.ts). */
export interface FactoryAuditInstanceDetailResponse {
  id: string;
  type: "INITIAL" | "REOPEN" | "SUB_AUDIT";
  parentId: string | null;
  vendorId: string;
  workspaceId: string;
  templateId: string;
  evaluationState: FactoryEvaluationState;
  targetPartCategories: FactoryPartCategory[];
  reopenUsed: boolean;
  createdAt: string;
  vendor: { name: string; code: string; processCategory: string };
  template: {
    id: string;
    name: string;
    processCategory: string;
    version: number;
  };
  children: FactoryAuditInstance[];
  assignments: Array<{
    id: string;
    auditorId: string;
    auditor: { first_name: string; last_name: string };
    role: string;
    status: FactoryAssignmentStatus;
    responses: FactoryAuditResponseResponse[];
  }>;
  results: FactoryAuditCheckpointResultResponse[];
  activeWorkflow: FactoryAuditActiveWorkflow;
}

// ── Normalized domain models ────────────────────────────────────────────

export interface FactoryAuditRoundProgressRow {
  assignmentId: string;
  auditorId: string;
  auditorName: string;
  role: string;
  status: FactoryAssignmentStatus;
  scoredCount: number;
  totalCheckpoints: number;
}

export interface FactoryAuditComparisonAuditorScore {
  assignmentId: string;
  auditorName: string;
  role: string;
  score: number | null;
  isNotApplicable: boolean;
  remark: string | null;
}

/** One checkpoint's comparison row, joined against the template's own
 * checklist tree for a display label/section — the comparison endpoint
 * itself only returns checkpointId (see
 * FactoryAuditComparisonRowResponse above), so this join is what the
 * mapper (factory-review.mappers.ts) exists to do. */
export interface FactoryAuditComparisonRow {
  checkpointId: string;
  sectionName: string;
  label: string;
  checkPoint: string;
  auditorScores: FactoryAuditComparisonAuditorScore[];
  /** Populated once finalize has created an AuditCheckpointResult for this
   * checkpoint — null beforehand. */
  finalizedScore: number | null;
  reviewerFlaggedForImprovement: boolean;
  reviewerRemark: string | null;
}

export interface FactoryAuditInstanceDetail {
  id: string;
  vendorName: string;
  vendorCode: string;
  templateName: string;
  templateId: string;
  evaluationState: FactoryEvaluationState;
  createdAt: string;
  /** An AuditCheckpointResult row exists for every checkpoint in scope. */
  isFinalized: boolean;
  /** Raw per-checkpoint finalized results — kept as-is (not re-mapped)
   * since mapComparisonRows (factory-review.mappers.ts) is what joins
   * these against the comparison table; this type just carries them
   * through from the instance detail read to wherever that join happens. */
  results: FactoryAuditCheckpointResultResponse[];
  activeWorkflow: FactoryAuditActiveWorkflow;
}

// ── Request payloads ────────────────────────────────────────────────────

export interface FlagFactoryAuditCheckpointPayload {
  remark: string;
}
