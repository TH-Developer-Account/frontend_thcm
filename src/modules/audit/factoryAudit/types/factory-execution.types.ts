// modules/audit/factoryAudit/types/factory-execution.types.ts
//
// Execution-side contracts for the Factory Audit auditor's own worklist:
// "My Assignments" list, one assignment's checklist, and evidence upload.
// Mirrors dealer-audit.types.ts's "Shared execution shapes" section — the
// item/section/form shapes come from shared/execution, re-exported here
// under Factory-flavoured names so this module's own code reads naturally.
//
// Factory has no self/review split (see factory-execution.mappers.ts's
// header comment): every AuditChecklistItem this module ever produces has
// review: null and clarification: null. It also has no isNotApplicable
// field in ChecklistItemFormValues — that's a real, accepted gap for this
// pass (see factory-execution.mappers.ts), not an oversight.

import type {
  AuditChecklistItem,
  AuditChecklistSection,
  AuditItemEvidence,
  AuditItemSelf,
  AuditScoreLevel,
  ChecklistItemFormValues,
} from "../../shared/execution/audit-execution.types.ts";
// LivePhotoValue is defined in EvidenceCaptureField.tsx, not re-exported
// from audit-execution.types.ts — import it from its actual source.
import type { LivePhotoValue } from "../../shared/components/EvidenceCaptureField.tsx";
import type { FactoryCriteriaByLevel } from "./factory-template.types.ts";

export type { ChecklistItemFormValues } from "../../shared/execution/audit-execution.types.ts";
export type { LivePhotoValue } from "../../shared/components/EvidenceCaptureField.tsx";

export type FactoryAuditEvidence = AuditItemEvidence;
export type FactoryAuditScoreLevel = AuditScoreLevel;
export type FactoryAuditItemSelf = AuditItemSelf;
export type FactoryAuditChecklistItem = AuditChecklistItem;
export type FactoryAuditSection = AuditChecklistSection;

/** AuditAssignment.status — confirmed Prisma enum. */
export type FactoryAssignmentStatus = "ASSIGNED" | "SUBMITTED" | "REASSIGNED";

// ── Raw API responses (camelCase — this backend doesn't snake_case) ────

export interface FactoryAssignmentVendorRefResponse {
  name: string;
  code: string;
  processCategory: string;
}

/** One row of GET /factory-audit/assignments/mine. */
export interface FactoryAuditAssignmentListItemResponse {
  assignmentId: string;
  auditInstanceId: string;
  vendor: FactoryAssignmentVendorRefResponse;
  role: string;
  status: FactoryAssignmentStatus;
  scoredCount: number;
  totalCheckpoints: number;
  createdAt: string;
}

export interface FactoryAuditResponseResponse {
  id: string;
  assignmentId: string;
  checkpointId: string;
  iteration: number;
  score: number | null;
  isNotApplicable: boolean;
  remark: string | null;
}

/** Raw Evidence row — no fileName/mimeType/sizeBytes columns on this model. */
export interface FactoryEvidenceResponse {
  id: string;
  s3Key: string;
  fileUrl: string;
  uploadedBy: string;
  capturedAt: string;
  geoLat: number | null;
  geoLng: number | null;
  accuracyMeters: number | null;
}

/** schema.prisma's FactoryAuditCheckpoint, spread with its response/evidence. */
export interface FactoryAuditCheckpointResponse {
  id: string;
  sectionId: string;
  order: number;
  label: string;
  checkPoint: string;
  weight: number;
  requiresEvidence: boolean;
  minEvidence: number | null;
  maxEvidence: number | null;
  criteria: FactoryCriteriaByLevel;
  response: FactoryAuditResponseResponse | null;
  evidence: FactoryEvidenceResponse[];
}

export interface FactoryAuditChecklistSectionResponse {
  id: string;
  name: string;
  order: number;
  checkpoints: FactoryAuditCheckpointResponse[];
}

/** GET /factory-audit/assignments/:assignmentId/checklist. */
export interface FactoryAuditAssignmentChecklistResponse {
  assignmentId: string;
  assignmentStatus: FactoryAssignmentStatus;
  vendor: { name: string; code: string };
  sections: FactoryAuditChecklistSectionResponse[];
}

// ── Normalized domain models ────────────────────────────────────────────

export interface FactoryAuditAssignmentListItem {
  assignmentId: string;
  auditInstanceId: string;
  vendorName: string;
  vendorCode: string;
  role: string;
  status: FactoryAssignmentStatus;
  scoredCount: number;
  totalCheckpoints: number;
  createdAt: string;
}

export interface FactoryAuditAssignmentChecklist {
  assignmentId: string;
  assignmentStatus: FactoryAssignmentStatus;
  vendorName: string;
  vendorCode: string;
  sections: FactoryAuditSection[];
}

// ── Request payloads ─────────────────────────────────────────────────────

/**
 * isNotApplicable is intentionally never sent by this pass's UI (see
 * factory-execution.mappers.ts) — always false — but the field stays on
 * the payload type since the backend accepts it and a later pass only
 * needs to start setting it, not add it here.
 */
export interface SaveFactoryCheckpointScorePayload {
  checkpointId: string;
  score: number | null;
  isNotApplicable: boolean;
  remark: string;
}

export interface UploadFactoryEvidenceMeta {
  latitude: number;
  longitude: number;
  accuracy_m: number | null;
  captured_at: string;
}

/** POST /assignments/:assignmentId/submit's response. */
export interface SubmitFactoryAssignmentResult {
  assignmentId: string;
  auditInstanceId: string;
  allSubmitted: boolean;
}

// ── Mutation variables ───────────────────────────────────────────────────

export interface SaveFactoryCheckpointScoreVariables {
  assignmentId: string;
  checkpointId: string;
  values: ChecklistItemFormValues;
}

export interface UploadFactoryEvidenceVariables {
  assignmentId: string;
  checkpointId: string;
  photo: LivePhotoValue;
}
