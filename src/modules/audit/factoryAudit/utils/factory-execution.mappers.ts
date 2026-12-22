// modules/audit/factoryAudit/utils/factory-execution.mappers.ts
//
// Shape conversion for the auditor-taking screen (backend checklist
// response <-> the shared audit-execution shapes <-> the shared
// SelfAssessmentForm's draft/payload shapes). This is the ONLY file that
// knows both the Factory checklist response shape and the module-neutral
// AuditChecklistItem shape — same role dealer-audit.mappers.ts plays for
// Dealer Audit.
//
// Deliberately narrower than Dealer's mapper, because Factory's model
// (and this pass's scope) is narrower:
//
//   • No reviewer split. Factory has no per-checkpoint "reviewer vs self"
//     — multiple auditors each independently score the whole checklist,
//     and a Reviewer later averages scores across auditors (see
//     finalizeFactoryAuditRoundScoring in factoryAudit.services.ts). So
//     every item this mapper produces has review: null and
//     clarification: null, and only SelfAssessmentForm is ever rendered
//     from it — never ReviewItemForm.
//
//   • No isNotApplicable in the UI. The backend's CheckpointScoreInput
//     accepts isNotApplicable, but the shared ChecklistItemFormValues
//     type (audit-execution.types.ts) has no field for it, and extending
//     that shared type would ripple into Dealer Audit for a Factory-only
//     need. mapFormToSaveCheckpointPayload below always sends
//     isNotApplicable: false. A checkpoint that is genuinely not
//     applicable for a given vendor cannot be marked so in this pass —
//     an accepted, visible gap (flagged to the user), not a silent one.
//
//   • isComplete is a single inline rule (score present, and enough
//     evidence if required), not Dealer's fuller
//     audit-execution.validation.ts framework — Factory has no
//     clarification states or mandatory-remarks rules for that framework
//     to add value over here.
//
//   • Evidence has no fileName/mimeType/sizeBytes columns on this
//     backend's Evidence model (schema.prisma) — fileName is derived from
//     the stored s3Key, and mimeType/sizeBytes are left null.

import { mapEvidenceToPhoto } from "../../shared/execution/audit-execution.mappers.ts";
import type {
  AuditChecklistItem,
  AuditScoreLevel,
  ChecklistItemFormValues,
} from "../../shared/execution/audit-execution.types.ts";
import type {
  FactoryAuditAssignmentChecklist,
  FactoryAuditAssignmentChecklistResponse,
  FactoryAuditAssignmentListItem,
  FactoryAuditAssignmentListItemResponse,
  FactoryAuditCheckpointResponse,
  FactoryAuditEvidence,
  FactoryEvidenceResponse,
  SaveFactoryCheckpointScorePayload,
  UploadFactoryEvidenceMeta,
} from "../types/factory-execution.types.ts";
import type { FactoryCriteriaByLevel } from "../types/factory-template.types.ts";
import type { LivePhotoValue } from "../../shared/components/EvidenceCaptureField.tsx";

// ── Assignment list ──────────────────────────────────────────────────────

export const mapFactoryAssignmentListItemResponse = (
  response: FactoryAuditAssignmentListItemResponse,
): FactoryAuditAssignmentListItem => ({
  assignmentId: response.assignmentId,
  auditInstanceId: response.auditInstanceId,
  vendorName: response.vendor.name,
  vendorCode: response.vendor.code,
  role: response.role,
  status: response.status,
  scoredCount: response.scoredCount,
  totalCheckpoints: response.totalCheckpoints,
  createdAt: response.createdAt,
});

// ── Evidence ──────────────────────────────────────────────────────────────

const s3KeyToFileName = (s3Key: string): string =>
  s3Key.split("/").pop() || s3Key;

export const mapFactoryEvidenceResponse = (
  response: FactoryEvidenceResponse,
): FactoryAuditEvidence => ({
  id: response.id,
  url: response.fileUrl,
  thumbnailUrl: null,
  fileName: s3KeyToFileName(response.s3Key),
  sizeBytes: null,
  mimeType: null,
  capturedAt: response.capturedAt,
  latitude: response.geoLat ?? 0,
  longitude: response.geoLng ?? 0,
  accuracyMeters: response.accuracyMeters ?? null,
});

// ── Criteria object -> score levels ───────────────────────────────────────

const uniqueAscending = (values: number[]): number[] =>
  [...new Set(values)].sort((a, b) => a - b);

const mapCriteriaToScoreLevels = (
  criteria: FactoryCriteriaByLevel,
): AuditScoreLevel[] =>
  Object.keys(criteria)
    .map((level) => ({ score: Number(level), criteria: criteria[level] ?? "" }))
    .sort((a, b) => a.score - b.score);

// A checkpoint counts complete once it has a score and, if evidence is
// required, enough of it — mirrors isCheckpointScored's score half
// (factoryAudit.services.ts) plus the evidence rule this pass's UI can
// actually satisfy (no isNotApplicable path — see header comment).
const isCheckpointComplete = (
  checkpoint: FactoryAuditCheckpointResponse,
): boolean => {
  if (checkpoint.response?.score == null) return false;
  if (!checkpoint.requiresEvidence) return true;
  const minEvidence = checkpoint.minEvidence ?? 1;
  return checkpoint.evidence.length >= minEvidence;
};

// ── Checkpoint -> AuditChecklistItem ──────────────────────────────────────

export const mapFactoryCheckpointToChecklistItem = (
  checkpoint: FactoryAuditCheckpointResponse,
  sectionName: string,
): AuditChecklistItem => {
  const scoreLevels = mapCriteriaToScoreLevels(checkpoint.criteria);
  const allowedScores = uniqueAscending(scoreLevels.map((l) => l.score));
  const minScore = allowedScores.length ? allowedScores[0] : 0;
  const maxScore = allowedScores.length
    ? allowedScores[allowedScores.length - 1]
    : 0;
  const minEvidenceCount = checkpoint.requiresEvidence
    ? (checkpoint.minEvidence ?? 1)
    : 0;
  const maxEvidenceCount = Math.max(
    minEvidenceCount,
    checkpoint.maxEvidence ?? minEvidenceCount,
  );

  return {
    id: checkpoint.id,
    sequence: checkpoint.order,
    sectionId: checkpoint.sectionId,
    sectionName,
    title: checkpoint.label,
    guidance: checkpoint.checkPoint,
    criteria: [],
    category: null,
    functionArea: null,
    isScored: true,
    scoreLevels,
    allowedScores,
    minScore,
    maxScore,
    evidenceRequired: checkpoint.requiresEvidence,
    minEvidenceCount,
    maxEvidenceCount,
    referencePhotoUrl: null,
    self: {
      score: checkpoint.response?.score ?? null,
      remarks: checkpoint.response?.remark ?? "",
      evidence: checkpoint.evidence.map(mapFactoryEvidenceResponse),
      // Not tracked on FactoryAuditResponse (schema.prisma) — there is no
      // "answered at" timestamp to report, unlike Dealer's item responses.
      answeredAt: null,
      isComplete: isCheckpointComplete(checkpoint),
    },
    // No reviewer/clarification surface in this pass — see header comment.
    review: null,
    clarification: null,
  };
};

// ── Checklist response -> domain ──────────────────────────────────────────

export const mapFactoryAssignmentChecklistResponse = (
  response: FactoryAuditAssignmentChecklistResponse,
): FactoryAuditAssignmentChecklist => ({
  assignmentId: response.assignmentId,
  assignmentStatus: response.assignmentStatus,
  vendorName: response.vendor.name,
  vendorCode: response.vendor.code,
  sections: response.sections
    .map((section) => ({
      id: section.id,
      sequence: section.order,
      name: section.name,
      items: section.checkpoints.map((checkpoint) =>
        mapFactoryCheckpointToChecklistItem(checkpoint, section.name),
      ),
    }))
    .sort((a, b) => a.sequence - b.sequence),
});

// ── Domain -> form ─────────────────────────────────────────────────────────

export const mapFactoryItemToFormValues = (
  item: AuditChecklistItem,
): ChecklistItemFormValues => ({
  score: item.self.score,
  remarks: item.self.remarks,
  evidence: item.self.evidence.map(mapEvidenceToPhoto),
});

// ── Form -> payload ────────────────────────────────────────────────────────

/** isNotApplicable is always false here — see this file's header comment. */
export const mapFormToSaveCheckpointPayload = (
  checkpointId: string,
  values: ChecklistItemFormValues,
): SaveFactoryCheckpointScorePayload => ({
  checkpointId,
  score: values.score,
  isNotApplicable: false,
  remark: values.remarks.trim(),
});

export const mapPhotoToUploadMeta = (
  photo: LivePhotoValue,
): UploadFactoryEvidenceMeta | null => {
  if (!photo.location) return null; // location is mandatory
  return {
    latitude: photo.location.latitude,
    longitude: photo.location.longitude,
    accuracy_m: photo.location.accuracy ?? null,
    captured_at: photo.location.capturedAt,
  };
};
