// modules/audit/shared/templates/AuditTemplateScoringMatrix.tsx
//
// Per-parameter scoring rubric. Two modes, differing only in what's
// validated/persisted around the matrix — not in how rows are edited:
//   • "flexible"  (Dealer) — "Include score?" Yes / No; Yes → one row per
//     score (0–5, any subset: 0/3/5, 1–5, 5/0 …) with the criteria that
//     earns it. No weight; evidence has a min/max count.
//   • "fixed0to4" (Factory) — always scored (no Yes/No toggle); carries a
//     `weight` used to combine checkpoint scores within a section, and
//     evidence is a single yes/no with no count. Starts pre-filled with
//     the common 4..0 rubric (see createFixedScoreLevels) as a sane
//     default, but — like "flexible" — rows can be added, removed, and
//     rescored freely; nothing locks them. The "fixed" in the mode name
//     refers to what it persists (weight, no evidence count), not to the
//     rows being immutable.
//
// Rows can be added / removed / prefilled from a preset in both modes.
// Criteria text is a multi-line textarea in both modes — real checksheets
// put full sentences in a criteria cell, not a short label.
//
// Row layout: each row is a flex item (not a fixed grid). On mobile it
// stacks full-width inside a light card so the number input, textarea and
// delete action never fight for space; from sm: up it lays out as a row,
// with a visible label on each field doing the job the old hidden header
// row used to do (that header disappeared below sm, leaving unlabeled
// inputs on small screens — this removes that gap instead of patching it).

import { Plus, Trash2 } from "lucide-react";
import {
  Controller,
  useFieldArray,
  useFormContext,
  useWatch,
} from "react-hook-form";

import Button from "../../../../components/common/Button";
import FormInput from "../../../../components/forms/FormInput";
import TextareaInput from "../../../../components/forms/TextareaInput";
import Radio from "../../../../components/forms/Radio";
import type { AuditTemplateScoreMode } from "./audit-template.schemas.ts";
import {
  SCORE_CRITERIA_MAX_LENGTH,
  SCORE_LEVEL_PRESETS,
  TEMPLATE_MAX_SCORE_LEVELS,
  TEMPLATE_SCORE_MAX,
  TEMPLATE_SCORE_MIN,
} from "./audit-template.constants.ts";
import type { AuditTemplateBuildFormValues } from "./audit.template.types.ts";
import {
  createScoreLevel,
  createScoreLevelsFromPreset,
  getArrayErrorMessage,
  getNextAvailableScore,
  getParameterMaxScore,
} from "./audit-template.utils.ts";

const INCLUDE_SCORE_OPTIONS = [
  { label: "Yes", value: "yes" },
  { label: "No", value: "no" },
];

type Props = {
  sectionIndex: number;
  parameterIndex: number;
  scoreMode?: AuditTemplateScoreMode;
  disabled?: boolean;
};

export default function AuditTemplateScoringMatrix({
  sectionIndex,
  parameterIndex,
  scoreMode = "flexible",
  disabled = false,
}: Props) {
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<AuditTemplateBuildFormValues>();

  const basePath =
    `sections.${sectionIndex}.parameters.${parameterIndex}` as const;
  // "Fixed" here only means "always scored, no Yes/No toggle" — see this
  // file's header comment. It does not lock the rows themselves.
  const isFixed = scoreMode === "fixed0to4";

  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: `${basePath}.scoreLevels`,
    keyName: "fieldKey",
  });

  const isScored = useWatch({ control, name: `${basePath}.isScored` });
  const scoreLevels = useWatch({ control, name: `${basePath}.scoreLevels` });

  const parameterErrors =
    errors.sections?.[sectionIndex]?.parameters?.[parameterIndex];
  const levelErrors = parameterErrors?.scoreLevels;
  const matrixError = getArrayErrorMessage(levelErrors);

  // Fixed mode is always scored — the matrix shows unconditionally.
  const isIncluded = isFixed ? true : isScored;

  const nextScore = getNextAvailableScore(scoreLevels ?? []);
  const canAddLevel =
    !disabled &&
    nextScore !== null &&
    fields.length < TEMPLATE_MAX_SCORE_LEVELS;
  const maxScore = getParameterMaxScore({
    isScored: isIncluded,
    scoreLevels: scoreLevels ?? [],
  });

  const idPrefix = `s${sectionIndex}-p${parameterIndex}`;

  return (
    <fieldset className="rounded-lg border border-(--color-border-default) bg-(--color-bg-surface) p-3">
      <legend className="sr-only">Scoring</legend>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {isFixed ? (
          <span className="text-xs font-semibold text-(--color-text-secondary)">
            Scoring rubric
          </span>
        ) : (
          <Controller
            control={control}
            name={`${basePath}.isScored`}
            render={({ field }) => (
              <Radio
                name={`${idPrefix}-include-score`}
                groupLabel="Include score?"
                options={INCLUDE_SCORE_OPTIONS}
                selectedValue={field.value ? "yes" : "no"}
                disabled={disabled}
                onChange={(value) => field.onChange(value === "yes")}
              />
            )}
          />
        )}

        {isIncluded ? (
          <span className="text-xs font-semibold text-(--color-text-secondary)">
            Max points:{" "}
            <span className="text-(--color-text-primary)">{maxScore}</span>
          </span>
        ) : (
          <span className="text-xs text-(--color-text-secondary)">
            Not scored — captured as an observation with remarks.
          </span>
        )}
      </div>

      {isIncluded ? (
        <div className="mt-3 space-y-2.5">
          {!isFixed ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-(--color-text-secondary)">
                Quick fill:
              </span>
              {SCORE_LEVEL_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  text={preset.label}
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => replace(createScoreLevelsFromPreset(preset))}
                />
              ))}
            </div>
          ) : null}

          <ul className="space-y-2.5">
            {fields.map((level, levelIndex) => {
              const rowErrors = Array.isArray(levelErrors)
                ? levelErrors[levelIndex]
                : undefined;
              // A quick visual anchor at the rubric's ends — the
              // worst and best score read at a glance without a
              // full color scale we don't otherwise have tokens for.
              const rowScore = scoreLevels?.[levelIndex]?.score;
              const edgeAccent =
                rowScore === TEMPLATE_SCORE_MAX
                  ? "sm:border-l-(--color-success)"
                  : rowScore === TEMPLATE_SCORE_MIN
                    ? "sm:border-l-(--color-error)"
                    : "sm:border-l-transparent";

              return (
                <li
                  key={level.fieldKey}
                  className={`flex flex-col gap-2 rounded-md border border-(--color-border-default) bg-(--color-bg-muted) p-2.5 sm:flex-row sm:items-start sm:gap-3 sm:border-0 sm:border-l-2 sm:bg-transparent sm:p-0 sm:pl-2.5 ${edgeAccent}`}
                >
                  <div className="w-full sm:w-28 sm:shrink-0">
                    <FormInput
                      id={`${idPrefix}-score-${levelIndex}`}
                      type="number"
                      inputMode="numeric"
                      label={`Score (${TEMPLATE_SCORE_MIN}–${TEMPLATE_SCORE_MAX})`}
                      min={TEMPLATE_SCORE_MIN}
                      max={TEMPLATE_SCORE_MAX}
                      step={1}
                      disabled={disabled}
                      error={rowErrors?.score?.message}
                      {...register(
                        `${basePath}.scoreLevels.${levelIndex}.score`,
                        {
                          valueAsNumber: true,
                        },
                      )}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <TextareaInput
                      id={`${idPrefix}-criteria-${levelIndex}`}
                      label="Criteria for this score"
                      rows={2}
                      placeholder="e.g. As per DIM"
                      maxLength={SCORE_CRITERIA_MAX_LENGTH}
                      disabled={disabled}
                      error={rowErrors?.criteria?.message}
                      {...register(
                        `${basePath}.scoreLevels.${levelIndex}.criteria`,
                      )}
                    />
                  </div>
                  <Button
                    appearance="icon"
                    variant="transparent"
                    size="sm"
                    Icon={Trash2}
                    aria-label={`Remove score row ${levelIndex + 1}`}
                    disabled={disabled}
                    className="self-end sm:mt-6 sm:self-start"
                    onClick={() => remove(levelIndex)}
                  />
                </li>
              );
            })}
          </ul>

          {matrixError ? (
            <p className="form-error-text" role="alert">
              {matrixError}
            </p>
          ) : null}

          <Button
            text={
              nextScore === null ? "All scores used" : `Add score ${nextScore}`
            }
            variant="outline"
            size="sm"
            Icon={Plus}
            disabled={!canAddLevel}
            onClick={() => {
              if (nextScore === null) return;
              append(createScoreLevel(nextScore));
            }}
          />
        </div>
      ) : null}
    </fieldset>
  );
}
