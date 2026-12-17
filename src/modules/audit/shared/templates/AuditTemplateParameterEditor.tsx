// modules/audit/shared/templates/AuditTemplateParameterEditor.tsx
import { type ReactNode, useMemo, useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import Button from "../../../../components/common/Button";
import FormInput from "../../../../components/forms/FormInput";
import Radio, { type RadioOption } from "../../../../components/forms/Radio";
import TextareaInput from "../../../../components/forms/TextareaInput";
import { FileUploadField } from "../../../../components/ui/FileUpload/FileUploadField";
import {
  createRemoteFileUploadValue,
  revokeFilePreview,
} from "../../../../components/ui/FileUpload/fileUpload.helpers";
import type { FileUploadValue } from "../../../../components/ui/FileUpload/fileUpload.types";
import { getAuditActionErrorMessage } from "../audit-error.utils.ts";
import AuditTemplateConfiguredField from "./AuditTemplateConfiguredField";
import AuditTemplateScoringMatrix from "./AuditTemplateScoringMatrix";
import {
  PARAMETER_GUIDANCE_MAX_LENGTH,
  PARAMETER_TITLE_MAX_LENGTH,
  PARAMETER_WEIGHT_MAX,
  PARAMETER_WEIGHT_MIN,
  TEMPLATE_EVIDENCE_MAX_LIMIT,
} from "./audit-template.constants.ts";
import type {
  AuditTemplateLayout,
  AuditTemplatePhotoUploader,
  AuditTemplateReferencePhoto,
  AuditTemplateScoreMode,
} from "./audit-template.schemas.ts";
import type {
  AuditTemplateBuildFormValues,
  AuditTemplateFieldConfig,
} from "./audit.template.types.ts";

type Props = {
  sectionIndex: number;
  parameterIndex: number;
  parameterCount: number;
  parameterFields: readonly AuditTemplateFieldConfig[];
  /**
   * "flat" (Dealer): Function / Category come first and the guidance box is
   * labelled "Check point / criteria".
   * "sections" (Factory): original order and 1.1 / 1.2 numbering.
   */
  layout?: AuditTemplateLayout;
  /** "fixed0to4" (Factory) shows the weight field and locks the rubric. */
  scoreMode?: AuditTemplateScoreMode;
  /**
   * Render only the form body. The Dealer builder puts each parameter in a
   * Card section, and the Card supplies the header, numbering and the
   * move / duplicate / delete actions.
   */
  bare?: boolean;
  disabled?: boolean;
  /**
   * Uploads a reference image and resolves with its storage key + URL.
   * Passing it turns on the optional "Reference image" field; modules that
   * have no reference images (Factory) simply do not pass it.
   */
  onUploadReferencePhoto?: AuditTemplatePhotoUploader;
  onMove: (fromIndex: number, toIndex: number) => void;
  onRemove: (index: number) => void;
  onDuplicate?: (index: number) => void;
  /**
   * Supplied by AuditTemplateSectionCard only for "sections" layout
   * (Factory), already wired to dnd-kit. When absent, the old up/down
   * move buttons are shown instead — Dealer always renders with `bare`,
   * so it never reaches the branch that uses this prop at all.
   */
  dragHandle?: ReactNode;
};

const EVIDENCE_OPTIONS: RadioOption[] = [
  { label: "Yes", value: "yes" },
  { label: "No", value: "no" },
];

// ── Reference image (optional) ────────────────────────────────────────

type ReferencePhotoFieldProps = {
  value: AuditTemplateReferencePhoto | null;
  upload: AuditTemplatePhotoUploader;
  disabled: boolean;
  error?: string;
  onChange: (value: AuditTemplateReferencePhoto | null) => void;
};

/**
 * Wraps the common FileUploadField. The file is uploaded as soon as it is
 * picked, and only the returned key / URL goes into the form — so nothing
 * breaks when the user moves between builder steps, and a failed upload
 * never blocks saving the checklist (the image is optional).
 */
function ReferencePhotoField({
  value,
  upload,
  disabled,
  error,
  onChange,
}: ReferencePhotoFieldProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileValue = useMemo<FileUploadValue | null>(
    () =>
      value
        ? createRemoteFileUploadValue({
            id: value.key,
            url: value.url,
            name: value.name,
          })
        : null,
    [value],
  );

  const handleChange = async (next: FileUploadValue | null) => {
    setUploadError(null);

    // Removed.
    if (!next) {
      onChange(null);
      return;
    }

    // Only a freshly picked file needs uploading.
    const file = next.file;
    if (!file) return;

    setIsUploading(true);
    try {
      const uploaded = await upload(file);
      onChange({ key: uploaded.key, url: uploaded.url, name: file.name });
    } catch (uploadFailure) {
      setUploadError(getAuditActionErrorMessage(uploadFailure, "template"));
    } finally {
      // The local preview is no longer needed once uploaded (or failed).
      revokeFilePreview(next);
      setIsUploading(false);
    }
  };

  return (
    <div className="rounded-lg border border-(--color-border-default) bg-(--color-bg-surface) p-3">
      <FileUploadField
        kind="image"
        label="Reference image (optional)"
        tooltip="An example photo for this parameter. JPG or PNG, up to 5 MB."
        value={fileValue}
        previewVariant="card"
        disabled={disabled || isUploading}
        error={uploadError ?? error}
        onChange={(next) => void handleChange(next)}
      />
      {isUploading ? (
        <p
          className="mt-1.5 text-xs text-(--color-text-secondary)"
          role="status"
          aria-live="polite"
        >
          Uploading image…
        </p>
      ) : null}
    </div>
  );
}

// ── Parameter editor ──────────────────────────────────────────────────

export default function AuditTemplateParameterEditor({
  sectionIndex,
  parameterIndex,
  parameterCount,
  parameterFields,
  layout = "sections",
  scoreMode = "flexible",
  bare = false,
  disabled = false,
  onUploadReferencePhoto,
  onRemove,
  onDuplicate,
  dragHandle,
}: Props) {
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<AuditTemplateBuildFormValues>();

  const isFlat = layout === "flat";
  const isFixedScoring = scoreMode === "fixed0to4";
  const basePath =
    `sections.${sectionIndex}.parameters.${parameterIndex}` as const;
  const parameterErrors =
    errors.sections?.[sectionIndex]?.parameters?.[parameterIndex];

  const evidenceRequired = useWatch({
    control,
    name: `${basePath}.evidenceRequired`,
  });

  const idPrefix = `s${sectionIndex}-p${parameterIndex}`;
  const displayNumber = isFlat
    ? `${parameterIndex + 1}`
    : `${sectionIndex + 1}.${parameterIndex + 1}`;

  const configuredFields =
    parameterFields.length > 0 ? (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {parameterFields.map((config) => (
          <AuditTemplateConfiguredField
            key={config.key}
            config={config}
            name={`${basePath}.attributes.${config.key}`}
            idPrefix={`${idPrefix}-`}
            disabled={disabled}
            error={parameterErrors?.attributes?.[config.key]?.message}
          />
        ))}
      </div>
    ) : null;

  const body = (
    <div className="min-w-0 flex-1 space-y-3">
      {/* Dealer: Function / Category lead the form. */}
      {isFlat ? configuredFields : null}

      <FormInput
        id={`${idPrefix}-title`}
        label="Parameter"
        required
        placeholder="e.g. Reception counter"
        maxLength={PARAMETER_TITLE_MAX_LENGTH}
        disabled={disabled}
        error={parameterErrors?.title?.message}
        {...register(`${basePath}.title`)}
      />

      <TextareaInput
        id={`${idPrefix}-guidance`}
        label={isFlat ? "Check point / criteria" : "How to inspect"}
        placeholder="e.g. Reception table & Tata Hitachi backdrop"
        rows={2}
        maxLength={PARAMETER_GUIDANCE_MAX_LENGTH}
        disabled={disabled}
        error={parameterErrors?.guidance?.message}
        {...register(`${basePath}.guidance`)}
      />

      {!isFlat ? configuredFields : null}

      {isFixedScoring ? (
        <div className="w-full sm:max-w-40">
          <FormInput
            id={`${idPrefix}-weight`}
            type="number"
            inputMode="decimal"
            label="Weight"
            required
            min={PARAMETER_WEIGHT_MIN}
            max={PARAMETER_WEIGHT_MAX}
            step="any"
            helperText="Relative weight within its section."
            disabled={disabled}
            error={parameterErrors?.weight?.message}
            {...register(`${basePath}.weight`, { valueAsNumber: true })}
          />
        </div>
      ) : null}

      <AuditTemplateScoringMatrix
        sectionIndex={sectionIndex}
        parameterIndex={parameterIndex}
        scoreMode={scoreMode}
        disabled={disabled}
      />

      <div className="rounded-lg border border-(--color-border-default) bg-(--color-bg-surface) p-3">
        <Controller
          control={control}
          name={`${basePath}.evidenceRequired`}
          render={({ field }) => (
            <Radio
              name={`${idPrefix}-evidence-required`}
              groupLabel="Photo evidence required"
              helperText="When Yes, the auditor must attach a photo for this parameter."
              options={EVIDENCE_OPTIONS}
              selectedValue={field.value ? "yes" : "no"}
              onChange={(next) => field.onChange(next === "yes")}
              disabled={disabled}
            />
          )}
        />

        {/*
         * Min/max photo counts now apply in both scoring modes — Factory's
         * backend grew minEvidence/maxEvidence columns on
         * FactoryAuditCheckpoint alongside Dealer's (see
         * modules/factory-audit/factoryAudit.services.ts's
         * assertEvidenceRulesForPublish), so there is one shared evidence
         * rule for both modules rather than a scoreMode-gated one.
         */}
        {evidenceRequired ? (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-sm">
            <FormInput
              id={`${idPrefix}-min-evidence`}
              type="number"
              inputMode="numeric"
              label="Min photos"
              required
              min={1}
              max={TEMPLATE_EVIDENCE_MAX_LIMIT}
              disabled={disabled}
              error={parameterErrors?.minEvidenceCount?.message}
              {...register(`${basePath}.minEvidenceCount`, {
                valueAsNumber: true,
              })}
            />
            <FormInput
              id={`${idPrefix}-max-evidence`}
              type="number"
              inputMode="numeric"
              label="Max photos"
              required
              min={1}
              max={TEMPLATE_EVIDENCE_MAX_LIMIT}
              disabled={disabled}
              error={parameterErrors?.maxEvidenceCount?.message}
              {...register(`${basePath}.maxEvidenceCount`, {
                valueAsNumber: true,
              })}
            />
          </div>
        ) : null}
      </div>

      {onUploadReferencePhoto ? (
        <Controller
          control={control}
          name={`${basePath}.referencePhoto`}
          render={({ field }) => (
            <ReferencePhotoField
              value={field.value ?? null}
              upload={onUploadReferencePhoto}
              disabled={disabled}
              error={parameterErrors?.referencePhoto?.message}
              onChange={field.onChange}
            />
          )}
        />
      ) : null}

      <p className="text-xs text-(--color-text-secondary)">
        Remarks are always available to the auditor and are optional.
      </p>
    </div>
  );

  if (bare) return body;

  // This wrapper is only reached in "sections" layout (Factory) — the
  // Dealer builder always passes `bare`, so it never renders this branch.
  // A divider between parameters (instead of its own border + fill) avoids
  // stacking a third bordered box on top of the scoring rubric's and the
  // evidence block's own boxes below. The number and the action icons sit
  // in their own header row above the body, rather than pinned to the
  // body's left/right edges by a hand-tuned top margin.
  return (
    <article
      className="border-t border-(--color-border-default) py-3 first:border-t-0 first:pt-0"
      aria-label={`Parameter ${displayNumber}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {dragHandle}
          <span
            className="text-xs font-bold text-(--color-text-secondary)"
            aria-hidden="true"
          >
            Parameter {displayNumber}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {onDuplicate ? (
            <Button
              appearance="icon"
              variant="transparent"
              size="sm"
              Icon={Copy}
              aria-label={`Duplicate parameter ${displayNumber}`}
              disabled={disabled}
              onClick={() => onDuplicate(parameterIndex)}
            />
          ) : null}
          <Button
            appearance="icon"
            variant="transparent"
            size="sm"
            Icon={Trash2}
            aria-label={`Delete parameter ${displayNumber}`}
            disabled={disabled}
            onClick={() => onRemove(parameterIndex)}
          />
        </div>
      </div>

      <div className="mt-2">{body}</div>
    </article>
  );
}
