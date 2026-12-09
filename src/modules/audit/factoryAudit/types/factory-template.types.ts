// modules/audit/factoryAudit/types/factory-template.types.ts
//
// Factory Audit's checklist-template domain + payload contracts. Kept
// separate from Dealer's dealer-template.types.ts — the two modules share
// the builder UI (audit/shared/templates) but not their persistence shape:
// Factory stores a fixed 0-4 criteria object and a per-checkpoint weight
// that Dealer's flexible/arbitrary-score model has no equivalent for.
//
// Confirmed against modules/factory-audit/factoryAudit.services.ts and
// schema.prisma (FactoryAuditTemplate / FactoryAuditSection /
// FactoryAuditCheckpoint) — not guessed.

import type { TemplateLifecycleStatus } from "../../shared/templates/audit.template.types.ts";

/** One score-level description, keyed "0"-"4" as the backend stores it. */
export type FactoryCriteriaByLevel = Record<
  "0" | "1" | "2" | "3" | "4",
  string
>;

export interface FactoryChecklistCheckpoint {
  id: string;
  order: number;
  label: string;
  checkPoint: string;
  weight: number;
  requiresEvidence: boolean;
  criteria: FactoryCriteriaByLevel;
}

export interface FactoryChecklistSection {
  id: string;
  order: number;
  name: string;
  /** Fraction, e.g. 0.4 = 40% — confirmed against the Prisma schema comment. */
  passThreshold: number;
  /**
   * Accepted by the backend and persisted, but NOT YET APPLIED there —
   * every section is gated on `passThreshold` regardless of vendor/part
   * criticality today. Keep this out of any copy implying it is an
   * active stricter gate (see factory-audit-fe-context.md §8).
   */
  elevatedPassThresholdForCriticalParts: number | null;
  checkpoints: FactoryChecklistCheckpoint[];
}

export interface FactoryChecklistTemplate {
  id: string;
  processCategory: string;
  name: string;
  version: number;
  status: TemplateLifecycleStatus;
  isActive: boolean;
  sections: FactoryChecklistSection[];
}

/**
 * One row of GET /factory-audit/templates — confirmed directly against
 * factoryAudit.services.ts's listFactoryAuditTemplates, which does a plain
 * `prisma.factoryAuditTemplate.findMany` with NO `include`: no sections,
 * so no section/checkpoint/parameter count and no "max points" are
 * available here without an N+1 fetch per template (the per-template GET
 * already exists for that — getTemplate — but fetching it for every row
 * just to show a count is the N+1 this module has already chosen to avoid
 * elsewhere, see FactoryAuditDashboardPage.tsx's header comment). A richer
 * listing row needs the backend's list endpoint extended with those
 * aggregates; until then this type only carries what it actually returns.
 */
export interface FactoryTemplateListItem {
  id: string;
  processCategory: string;
  name: string;
  version: number;
  isActive: boolean;
  status: TemplateLifecycleStatus;
  createdAt: string;
  updatedAt: string;
}

// ── Request payloads ────────────────────────────────────────────────────
//
// Only DRAFT templates can be edited (PATCH), and the backend replaces all
// sections wholesale on every edit (deleteMany + recreate — see
// updateFactoryAuditTemplateDraft) rather than diffing by id, so neither
// payload below needs to carry section/checkpoint ids.

export interface FactoryCheckpointPayload {
  order: number;
  label: string;
  checkPoint: string;
  weight: number;
  requiresEvidence: boolean;
  criteria: FactoryCriteriaByLevel;
}

export interface FactorySectionPayload {
  order: number;
  name: string;
  passThreshold: number;
  elevatedPassThresholdForCriticalParts?: number;
  checkpoints: FactoryCheckpointPayload[];
}

export interface CreateFactoryTemplatePayload {
  processCategory: string;
  name: string;
  sections: FactorySectionPayload[];
}

export interface UpdateFactoryTemplatePayload {
  name?: string;
  sections?: FactorySectionPayload[];
}
