// modules/audit/factoryAudit/utils/factory-template.mappers.ts
//
// Factory template shape conversion — the ONLY place that knows both the
// Factory domain model and the shared builder form shape.
//
//   backend domain ──▶ builder form values ──▶ create/update payload
//
// Two shape conversions have no Dealer equivalent and are specific to
// Factory's fixed 0-4 model:
//   • criteria: backend keyed object {"0".."4"} <-> builder's
//     scoreLevels array of {score, criteria}
//   • evidence: backend boolean `requiresEvidence` only — Factory has no
//     min/max evidence count, so the builder's min/max fields are simply
//     never read from or written to (see AuditTemplateParameterEditor,
//     which hides those inputs in fixed-score mode, and
//     audit-template.schemas.ts's validateEvidence, which skips them
//     entirely in "fixed0to4" mode). minEvidenceCount/maxEvidenceCount are
//     declared as plain `number` on the shared form shape (never nullable
//     — see auditTemplateParameterSchema), so NaN, not null, is the
//     correct "not applicable here" value — the same convention the
//     shared schema already uses for every other empty number input.

import type { ServerFieldError } from "../../shared/audit-error.utils.ts";
import type {
  AuditTemplateBuilderValues,
  AuditTemplateParameterFormValues,
} from "../../shared/templates/audit.template.types.ts";
import {
  createClientId,
  createEmptySection,
  createScoreLevel,
} from "../../shared/templates/audit-template.utils.ts";
import {
  FACTORY_DETAIL_FIELD_KEYS,
  FACTORY_TEMPLATE_PARAMETER_FIELDS,
} from "../config/factory-template.config.ts";
import type {
  CreateFactoryTemplatePayload,
  FactoryChecklistCheckpoint,
  FactoryChecklistTemplate,
  FactoryCriteriaByLevel,
  UpdateFactoryTemplatePayload,
} from "../types/factory-template.types.ts";

const CRITERIA_LEVELS = ["0", "1", "2", "3", "4"] as const;

// ── Criteria object <-> score levels array ──────────────────────────────

const mapCriteriaByLevelToScoreLevels = (criteria: FactoryCriteriaByLevel) =>
  CRITERIA_LEVELS.map((level) =>
    createScoreLevel(Number(level), criteria[level] ?? ""),
  ).sort((a, b) => b.score - a.score); // 4 → 0, matches the builder's display order

const mapScoreLevelsToCriteriaByLevel = (
  levels: AuditTemplateParameterFormValues["scoreLevels"],
): FactoryCriteriaByLevel => {
  const byScore = new Map(levels.map((level) => [String(level.score), level]));
  const criteria = {} as FactoryCriteriaByLevel;
  for (const level of CRITERIA_LEVELS) {
    criteria[level] = (byScore.get(level)?.criteria ?? "").trim();
  }
  return criteria;
};

// ── Percentage <-> fraction ──────────────────────────────────────────────
//
// The backend stores pass thresholds as a fraction (0.4 = 40%, see the
// Prisma schema comment); the builder shows and edits a whole percentage.
// A threshold left blank by the admin is NaN from the form (numberOrEmpty),
// never a real number — isFiniteNumber is what keeps that NaN (or an
// optional field the admin cleared) from being coerced into a stray 0 in
// the payload instead of simply being left out.
const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

// ── Domain → builder form values ────────────────────────────────────────

const mapCheckpointToParameterForm = (
  checkpoint: FactoryChecklistCheckpoint,
): AuditTemplateParameterFormValues => ({
  id: createClientId(),
  serverId: checkpoint.id,
  title: checkpoint.label,
  guidance: checkpoint.checkPoint,
  attributes: {},
  isScored: true,
  scoreLevels: mapCriteriaByLevelToScoreLevels(checkpoint.criteria),
  weight: checkpoint.weight,
  evidenceRequired: checkpoint.requiresEvidence,
  // Not applicable in fixed0to4 mode — see this file's header comment.
  minEvidenceCount: NaN,
  maxEvidenceCount: NaN,
  referencePhoto: null,
});

export const mapFactoryTemplateToBuilderValues = (
  template: FactoryChecklistTemplate,
): AuditTemplateBuilderValues => ({
  details: {
    name: template.name,
    // Factory has no description column — the shared Details step
    // still renders the field, but nothing downstream reads or
    // persists it for this module.
    description: "",
    fields: {
      [FACTORY_DETAIL_FIELD_KEYS.processCategory]: template.processCategory,
    },
  },
  sections: template.sections.length
    ? template.sections.map((section) => ({
        id: createClientId(),
        serverId: section.id,
        name: section.name,
        passThreshold: Math.round(section.passThreshold * 100),
        elevatedPassThresholdForCriticalParts: isFiniteNumber(
          section.elevatedPassThresholdForCriticalParts,
        )
          ? Math.round(section.elevatedPassThresholdForCriticalParts * 100)
          : undefined,
        parameters: section.checkpoints.map(mapCheckpointToParameterForm),
      }))
    : [createEmptySection(FACTORY_TEMPLATE_PARAMETER_FIELDS, "fixed0to4")],
});

// ── Builder form values → payload ───────────────────────────────────────

const isBlankParameter = (parameter: AuditTemplateParameterFormValues) =>
  !parameter.title.trim() && !parameter.guidance.trim();

const mapParameterToCheckpointPayload = (
  parameter: AuditTemplateParameterFormValues,
  order: number,
) => {
  const title = parameter.title.trim();

  return {
    order,
    label: title,
    // checkPoint is mandatory server-side; fall back to the title when
    // no guidance was typed (same trick Dealer's mapper uses for its
    // own mandatory checkPoint field).
    checkPoint: parameter.guidance.trim() || title,
    weight: isFiniteNumber(parameter.weight) ? parameter.weight : 1,
    requiresEvidence: parameter.evidenceRequired,
    criteria: mapScoreLevelsToCriteriaByLevel(parameter.scoreLevels),
  };
};

export const mapBuilderValuesToCreateFactoryTemplatePayload = (
  values: AuditTemplateBuilderValues,
): CreateFactoryTemplatePayload => ({
  processCategory: (
    values.details.fields[FACTORY_DETAIL_FIELD_KEYS.processCategory] ?? ""
  ).trim(),
  name: values.details.name.trim(),
  sections: values.sections.map((section, sectionOrder) => {
    const passThreshold = isFiniteNumber(section.passThreshold)
      ? section.passThreshold
      : 0;
    const elevatedPassThreshold = section.elevatedPassThresholdForCriticalParts;

    return {
      order: sectionOrder + 1,
      name: section.name.trim(),
      // Stored as a fraction (0.4 = 40%) — divide the builder's whole
      // percentage back down on the way out.
      passThreshold: passThreshold / 100,
      ...(isFiniteNumber(elevatedPassThreshold)
        ? {
            elevatedPassThresholdForCriticalParts: elevatedPassThreshold / 100,
          }
        : {}),
      checkpoints: section.parameters
        .filter((parameter) => !isBlankParameter(parameter))
        .map((parameter, index) =>
          mapParameterToCheckpointPayload(parameter, index + 1),
        ),
    };
  }),
});

export const mapBuilderValuesToUpdateFactoryTemplatePayload = (
  values: AuditTemplateBuilderValues,
): UpdateFactoryTemplatePayload => {
  const { name, sections } =
    mapBuilderValuesToCreateFactoryTemplatePayload(values);
  return { name, sections };
};

// ── Server validation errors → form fields ──────────────────────────────

export interface FormFieldErrorTarget {
  name: string;
  message: string;
}

export interface MappedServerErrors {
  details: FormFieldErrorTarget[];
  build: FormFieldErrorTarget[];
  /** Messages with no matching field (shown in the toast only). */
  unmapped: ServerFieldError[];
}

/**
 * The payload's sections/checkpoints are blank-filtered and re-ordered
 * from 1, so "sections.0.checkpoints.2" is not necessarily form row 2.
 * Rebuild the same (section, row) positions the server actually saw.
 */
const getPayloadCheckpointPositions = (
  values: AuditTemplateBuilderValues,
): Array<Array<{ parameterIndex: number }>> =>
  values.sections.map((section) =>
    section.parameters
      .map((parameter, parameterIndex) => ({ parameter, parameterIndex }))
      .filter(({ parameter }) => !isBlankParameter(parameter))
      .map(({ parameterIndex }) => ({ parameterIndex })),
  );

const CHECKPOINT_FIELD_TO_FORM: Record<string, string> = {
  label: "title",
  checkPoint: "guidance",
  weight: "weight",
};

const SECTION_FIELD_TO_FORM: Record<string, string> = {
  name: "name",
  passThreshold: "passThreshold",
  elevatedPassThresholdForCriticalParts:
    "elevatedPassThresholdForCriticalParts",
};

export const mapServerErrorsToFormErrors = (
  errors: readonly ServerFieldError[],
  values: AuditTemplateBuilderValues,
): MappedServerErrors => {
  const result: MappedServerErrors = { details: [], build: [], unmapped: [] };
  const positions = getPayloadCheckpointPositions(values);

  for (const error of errors) {
    if (error.path === "name") {
      result.details.push({ name: error.path, message: error.message });
      continue;
    }
    if (error.path === "processCategory") {
      result.details.push({
        name: `fields.${FACTORY_DETAIL_FIELD_KEYS.processCategory}`,
        message: error.message,
      });
      continue;
    }

    const checkpointMatch = /^sections\.(\d+)\.checkpoints\.(\d+)\.(.+)$/.exec(
      error.path,
    );
    if (checkpointMatch) {
      const sectionIndex = Number(checkpointMatch[1]);
      const parameterIndex =
        positions[sectionIndex]?.[Number(checkpointMatch[2])]?.parameterIndex;
      if (parameterIndex === undefined) {
        result.unmapped.push(error);
        continue;
      }
      const formField = CHECKPOINT_FIELD_TO_FORM[checkpointMatch[3]] ?? "title";
      result.build.push({
        name: `sections.${sectionIndex}.parameters.${parameterIndex}.${formField}`,
        message: error.message,
      });
      continue;
    }

    const sectionMatch = /^sections\.(\d+)\.([^.]+)$/.exec(error.path);
    const sectionFormField = sectionMatch
      ? SECTION_FIELD_TO_FORM[sectionMatch[2]]
      : undefined;
    if (sectionMatch && sectionFormField) {
      result.build.push({
        name: `sections.${Number(sectionMatch[1])}.${sectionFormField}`,
        message: error.message,
      });
      continue;
    }

    result.unmapped.push(error);
  }

  return result;
};
