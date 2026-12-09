// modules/audit/shared/templates/audit-template.schemas.ts
//
// One zod schema per builder form:
//   • Details step  → createAuditTemplateDetailsSchema(detailFields)
//   • Build step    → createAuditTemplateBuildSchema(parameterFields, layout, scoreMode)
// Each module passes its own field configs, so a Factory Audit
// "plant type" or a Dealer Audit "facility type" is validated here
// without the schema knowing either module exists.

import { z } from "zod";

import {
  PARAMETER_GUIDANCE_MAX_LENGTH,
  PARAMETER_TITLE_MAX_LENGTH,
  PARAMETER_WEIGHT_MAX,
  PARAMETER_WEIGHT_MIN,
  SCORE_CRITERIA_MAX_LENGTH,
  SECTION_NAME_MAX_LENGTH,
  TEMPLATE_DESCRIPTION_MAX_LENGTH,
  TEMPLATE_EVIDENCE_MAX_LIMIT,
  TEMPLATE_MAX_SCORE_LEVELS,
  TEMPLATE_MIN_SCORE_LEVELS,
  TEMPLATE_NAME_MAX_LENGTH,
  TEMPLATE_SCORE_MAX,
  TEMPLATE_SCORE_MIN,
} from "./audit-template.constants.ts";
import type { AuditTemplateFieldConfig } from "./audit.template.types.ts";

/**
 * "sections" — checklist is grouped into named sections (Factory Audit).
 * "flat"     — one flat list of parameters; sections are hidden and their
 *              names are optional (Dealer Audit).
 */
export type AuditTemplateLayout = "sections" | "flat";

/**
 * "flexible" (Dealer, default) — the admin chooses which scores to use
 * (0–5, any subset) and how many rows; parameters can also be unscored.
 * "fixed0to4" (Factory) — every parameter uses the same 5-row 4..0
 * rubric (only the criteria text is edited) and carries a `weight` used
 * to combine checkpoint scores within a section; sections carry a
 * `passThreshold` (and an optional elevated threshold for critical
 * parts). Dealer never sets these — they stay optional on the shared
 * shape so its payloads are unaffected.
 */
export type AuditTemplateScoreMode = "flexible" | "fixed0to4";

// Number inputs registered with `valueAsNumber` yield NaN when empty.
// NaN is accepted by the shape and rejected by the refinements below, so
// the rules only fire when they are relevant (e.g. evidence enabled).
const numberOrEmpty = z.number().or(z.nan());

// ── Configurable-field validation ─────────────────────────────────────

const validateConfiguredFields = (
  configs: readonly AuditTemplateFieldConfig[],
  values: Record<string, string>,
  ctx: z.RefinementCtx,
  basePath: ReadonlyArray<string | number>,
) => {
  for (const config of configs) {
    const value = (values[config.key] ?? "").trim();
    const path = [...basePath, config.key];

    if (!value) {
      if (config.required) {
        ctx.addIssue({
          code: "custom",
          path,
          message: `${config.label} is required`,
        });
      }
      continue;
    }

    if (
      config.type === "select" &&
      !config.options.some((option) => option.value === value)
    ) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `Select a valid ${config.label.toLowerCase()}`,
      });
    }

    if (
      config.type === "text" &&
      config.maxLength !== undefined &&
      value.length > config.maxLength
    ) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `${config.label} cannot exceed ${config.maxLength} characters`,
      });
    }
  }
};

// ── Details step ──────────────────────────────────────────────────────

export const auditTemplateDetailsSchemaShape = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Template name is required")
    .max(
      TEMPLATE_NAME_MAX_LENGTH,
      `Template name cannot exceed ${TEMPLATE_NAME_MAX_LENGTH} characters`,
    ),
  description: z
    .string()
    .trim()
    .max(
      TEMPLATE_DESCRIPTION_MAX_LENGTH,
      `Description cannot exceed ${TEMPLATE_DESCRIPTION_MAX_LENGTH} characters`,
    ),
  fields: z.record(z.string(), z.string()),
});

export const createAuditTemplateDetailsSchema = (
  detailFields: readonly AuditTemplateFieldConfig[],
) =>
  auditTemplateDetailsSchemaShape.superRefine((values, ctx) => {
    validateConfiguredFields(detailFields, values.fields, ctx, ["fields"]);
  });

// ── Scoring matrix ────────────────────────────────────────────────────

export const auditTemplateScoreLevelSchema = z.object({
  id: z.string(),
  score: numberOrEmpty,
  criteria: z.string(),
});

type ScoreLevelShape = z.infer<typeof auditTemplateScoreLevelSchema>;

/**
 * Rules for a scored parameter in "flexible" mode. Exported separately so
 * it can be unit tested and reused by execution-side validation later.
 */
export const validateScoreLevels = (
  levels: readonly ScoreLevelShape[],
  ctx: z.RefinementCtx,
  basePath: ReadonlyArray<string | number>,
) => {
  if (levels.length < TEMPLATE_MIN_SCORE_LEVELS) {
    ctx.addIssue({
      code: "custom",
      path: [...basePath],
      message: `Add at least ${TEMPLATE_MIN_SCORE_LEVELS} score levels`,
    });
  }

  if (levels.length > TEMPLATE_MAX_SCORE_LEVELS) {
    ctx.addIssue({
      code: "custom",
      path: [...basePath],
      message: `A parameter can have at most ${TEMPLATE_MAX_SCORE_LEVELS} score levels`,
    });
  }

  const seenScores = new Map<number, number>();

  levels.forEach((level, index) => {
    const scorePath = [...basePath, index, "score"];
    const criteriaPath = [...basePath, index, "criteria"];

    if (Number.isNaN(level.score)) {
      ctx.addIssue({
        code: "custom",
        path: scorePath,
        message: "Enter a score",
      });
    } else if (!Number.isInteger(level.score)) {
      ctx.addIssue({
        code: "custom",
        path: scorePath,
        message: "Use whole numbers only",
      });
    } else if (
      level.score < TEMPLATE_SCORE_MIN ||
      level.score > TEMPLATE_SCORE_MAX
    ) {
      ctx.addIssue({
        code: "custom",
        path: scorePath,
        message: `Score must be between ${TEMPLATE_SCORE_MIN} and ${TEMPLATE_SCORE_MAX}`,
      });
    } else if (seenScores.has(level.score)) {
      ctx.addIssue({
        code: "custom",
        path: scorePath,
        message: `Score ${level.score} is already used`,
      });
    } else {
      seenScores.set(level.score, index);
    }

    const criteria = level.criteria.trim();
    if (!criteria) {
      ctx.addIssue({
        code: "custom",
        path: criteriaPath,
        message: "Describe what earns this score",
      });
    } else if (criteria.length > SCORE_CRITERIA_MAX_LENGTH) {
      ctx.addIssue({
        code: "custom",
        path: criteriaPath,
        message: `Criteria cannot exceed ${SCORE_CRITERIA_MAX_LENGTH} characters`,
      });
    }
  });
};

/**
 * Rules for a scored parameter in "fixed0to4" mode. The five rows (score,
 * count, order) are locked by the UI, so only the criteria text needs
 * validating here.
 */
const validateFixedScoreLevels = (
  levels: readonly ScoreLevelShape[],
  ctx: z.RefinementCtx,
  basePath: ReadonlyArray<string | number>,
) => {
  levels.forEach((level, index) => {
    const criteriaPath = [...basePath, index, "criteria"];
    const criteria = level.criteria.trim();
    if (!criteria) {
      ctx.addIssue({
        code: "custom",
        path: criteriaPath,
        message: "Describe what earns this score",
      });
    } else if (criteria.length > SCORE_CRITERIA_MAX_LENGTH) {
      ctx.addIssue({
        code: "custom",
        path: criteriaPath,
        message: `Criteria cannot exceed ${SCORE_CRITERIA_MAX_LENGTH} characters`,
      });
    }
  });
};

// ── Reference photo ───────────────────────────────────────────────────

/**
 * Optional example image for a parameter (Dealer Audit). Only the uploaded
 * file's reference is kept in the form — never a File or blob URL — so it
 * survives moving between builder steps.
 */
export const auditTemplateReferencePhotoSchema = z.object({
  /** Storage key returned by the upload; this is what gets saved. */
  key: z.string(),
  /** Preview URL (may be empty when the server could not sign one). */
  url: z.string(),
  name: z.string(),
});

export type AuditTemplateReferencePhoto = z.infer<
  typeof auditTemplateReferencePhotoSchema
>;

/**
 * Module-supplied upload call. When a module passes one to the builder the
 * "Reference image" field appears; without it (Factory Audit) it is hidden.
 */
export type AuditTemplatePhotoUploader = (
  file: File,
) => Promise<{ key: string; url: string }>;

// ── Parameter ─────────────────────────────────────────────────────────

export const auditTemplateParameterSchema = z.object({
  /** Client key for React / field arrays. Never sent to the server. */
  id: z.string(),
  /** Persisted id — null until the server has created the parameter. */
  serverId: z.string().nullable(),
  title: z
    .string()
    .trim()
    .min(1, "Parameter title is required")
    .max(
      PARAMETER_TITLE_MAX_LENGTH,
      `Title cannot exceed ${PARAMETER_TITLE_MAX_LENGTH} characters`,
    ),
  guidance: z
    .string()
    .trim()
    .max(
      PARAMETER_GUIDANCE_MAX_LENGTH,
      `Guidance cannot exceed ${PARAMETER_GUIDANCE_MAX_LENGTH} characters`,
    ),
  attributes: z.record(z.string(), z.string()),
  isScored: z.boolean(),
  scoreLevels: z.array(auditTemplateScoreLevelSchema),
  evidenceRequired: z.boolean(),
  minEvidenceCount: numberOrEmpty,
  maxEvidenceCount: numberOrEmpty,
  /** Optional. Absent for modules that do not use reference images. */
  referencePhoto: auditTemplateReferencePhotoSchema.nullable().optional(),
  /**
   * Optional. Only used in "fixed0to4" scoring mode (Factory), to combine
   * this checkpoint's score with others in its section. Dealer never
   * sets this, so it stays optional on the shared shape.
   */
  weight: numberOrEmpty.optional(),
});

type ParameterShape = z.infer<typeof auditTemplateParameterSchema>;

/**
 * Evidence rules differ by scoring mode: "flexible" (Dealer) lets the
 * admin set a min/max photo count; "fixed0to4" (Factory) persists only a
 * single requiresEvidence boolean — there is no count field on that
 * backend to validate (see factoryAudit.services.ts's CheckpointInput,
 * and AuditTemplateParameterEditor, which hides the count inputs in this
 * mode for the same reason). Validating them here regardless of mode
 * would block every Factory checkpoint that requires evidence, since its
 * min/max fields are never populated.
 */
const validateEvidence = (
  parameter: ParameterShape,
  ctx: z.RefinementCtx,
  scoreMode: AuditTemplateScoreMode,
) => {
  if (scoreMode === "fixed0to4") return;
  if (!parameter.evidenceRequired) return;

  const { minEvidenceCount: min, maxEvidenceCount: max } = parameter;

  if (Number.isNaN(min) || !Number.isInteger(min) || min < 1) {
    ctx.addIssue({
      code: "custom",
      path: ["minEvidenceCount"],
      message: "Minimum photos must be at least 1",
    });
  }

  if (
    Number.isNaN(max) ||
    !Number.isInteger(max) ||
    max > TEMPLATE_EVIDENCE_MAX_LIMIT
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["maxEvidenceCount"],
      message: `Maximum photos must be between 1 and ${TEMPLATE_EVIDENCE_MAX_LIMIT}`,
    });
  } else if (!Number.isNaN(min) && max < min) {
    ctx.addIssue({
      code: "custom",
      path: ["maxEvidenceCount"],
      message: "Maximum cannot be less than minimum",
    });
  }
};

const validateWeight = (parameter: ParameterShape, ctx: z.RefinementCtx) => {
  const { weight } = parameter;
  if (
    weight === undefined ||
    Number.isNaN(weight) ||
    weight < PARAMETER_WEIGHT_MIN ||
    weight > PARAMETER_WEIGHT_MAX
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["weight"],
      message: `Weight must be between ${PARAMETER_WEIGHT_MIN} and ${PARAMETER_WEIGHT_MAX}`,
    });
  }
};

export const createAuditTemplateParameterSchema = (
  parameterFields: readonly AuditTemplateFieldConfig[],
  scoreMode: AuditTemplateScoreMode = "flexible",
) =>
  auditTemplateParameterSchema.superRefine((parameter, ctx) => {
    validateConfiguredFields(parameterFields, parameter.attributes, ctx, [
      "attributes",
    ]);
    if (scoreMode === "fixed0to4") {
      validateFixedScoreLevels(parameter.scoreLevels, ctx, ["scoreLevels"]);
      validateWeight(parameter, ctx);
    } else if (parameter.isScored) {
      validateScoreLevels(parameter.scoreLevels, ctx, ["scoreLevels"]);
    }
    validateEvidence(parameter, ctx, scoreMode);
  });

// ── Section / Build step ──────────────────────────────────────────────

const sectionNameMaxMessage = `Section name cannot exceed ${SECTION_NAME_MAX_LENGTH} characters`;

const requiredSectionName = z
  .string()
  .trim()
  .min(1, "Section name is required")
  .max(SECTION_NAME_MAX_LENGTH, sectionNameMaxMessage);

/** Flat layout: the section is an implicit, hidden container. */
const optionalSectionName = z
  .string()
  .trim()
  .max(SECTION_NAME_MAX_LENGTH, sectionNameMaxMessage);

const sectionBase = {
  id: z.string(),
  serverId: z.string().nullable(),
  name: requiredSectionName,
  /**
   * Optional. Only used in "fixed0to4" scoring mode (Factory): the
   * minimum weighted score a section must reach to pass, and an
   * optional higher bar for sections covering critical parts. Dealer
   * never sets these, so they stay optional on the shared shape.
   */
  passThreshold: numberOrEmpty.optional(),
  elevatedPassThresholdForCriticalParts: numberOrEmpty.optional(),
};

export const auditTemplateSectionSchema = z.object({
  ...sectionBase,
  parameters: z
    .array(auditTemplateParameterSchema)
    .min(1, "Add at least one parameter to this section"),
});

export const auditTemplateBuildSchemaShape = z.object({
  sections: z
    .array(auditTemplateSectionSchema)
    .min(1, "Add at least one section"),
});

const validateUniqueSectionNames = (
  sections: ReadonlyArray<{ name: string }>,
  ctx: z.RefinementCtx,
) => {
  const seen = new Set<string>();
  sections.forEach((section, index) => {
    const key = section.name.trim().toLowerCase();
    if (!key) return;
    if (seen.has(key)) {
      ctx.addIssue({
        code: "custom",
        path: ["sections", index, "name"],
        message: "Another section already uses this name",
      });
    }
    seen.add(key);
  });
};

/**
 * Pass-threshold rules for "fixed0to4" mode. The elevated threshold is
 * optional — it is only checked once set, and must not sit below the
 * section's own pass threshold.
 */
const validateSectionThresholds = (
  sections: ReadonlyArray<{
    passThreshold?: number;
    elevatedPassThresholdForCriticalParts?: number;
  }>,
  ctx: z.RefinementCtx,
) => {
  sections.forEach((section, index) => {
    const { passThreshold, elevatedPassThresholdForCriticalParts: elevated } =
      section;

    if (
      passThreshold === undefined ||
      Number.isNaN(passThreshold) ||
      passThreshold < 0 ||
      passThreshold > 100
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["sections", index, "passThreshold"],
        message: "Enter a pass threshold between 0 and 100",
      });
    }

    if (elevated === undefined || Number.isNaN(elevated)) return;

    if (elevated < 0 || elevated > 100) {
      ctx.addIssue({
        code: "custom",
        path: ["sections", index, "elevatedPassThresholdForCriticalParts"],
        message: "Elevated threshold must be between 0 and 100",
      });
    } else if (
      passThreshold !== undefined &&
      !Number.isNaN(passThreshold) &&
      elevated < passThreshold
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["sections", index, "elevatedPassThresholdForCriticalParts"],
        message: "Elevated threshold cannot be lower than the pass threshold",
      });
    }
  });
};

export const createAuditTemplateBuildSchema = (
  parameterFields: readonly AuditTemplateFieldConfig[],
  layout: AuditTemplateLayout = "sections",
  scoreMode: AuditTemplateScoreMode = "flexible",
) => {
  const isFlat = layout === "flat";
  const isFixedScoring = scoreMode === "fixed0to4";

  return z
    .object({
      sections: z
        .array(
          z.object({
            ...sectionBase,
            name: isFlat ? optionalSectionName : requiredSectionName,
            parameters: z
              .array(
                createAuditTemplateParameterSchema(parameterFields, scoreMode),
              )
              .min(
                1,
                isFlat
                  ? "Add at least one parameter"
                  : "Add at least one parameter to this section",
              ),
          }),
        )
        .min(1, "Add at least one section"),
    })
    .superRefine((values, ctx) => {
      if (!isFlat) validateUniqueSectionNames(values.sections, ctx);
      if (isFixedScoring) validateSectionThresholds(values.sections, ctx);
    });
};
