// modules/audit/shared/templates/AuditTemplateBuildStep.tsx
import type { FormEventHandler } from "react";
import { Plus } from "lucide-react";
import {
  FormProvider,
  useFieldArray,
  type UseFormReturn,
} from "react-hook-form";
import { closestCenter, DndContext, type DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import Button from "../../../../components/common/Button";
import AuditTemplateSectionCard from "./AuditTemplateSectionCard";
import {
  AuditTemplateDragHandle,
  AuditTemplateSortableItem,
  resolveDragReorder,
  useReorderSensors,
} from "./AuditTemplateSortableItem";
import type {
  AuditTemplateLayout,
  AuditTemplatePhotoUploader,
  AuditTemplateScoreMode,
} from "./audit-template.schemas.ts";
import type {
  AuditTemplateBuildFormValues,
  AuditTemplateFieldConfig,
} from "./audit.template.types.ts";
import {
  createEmptySection,
  getArrayErrorMessage,
} from "./audit-template.utils.ts";

type Props = {
  form: UseFormReturn<AuditTemplateBuildFormValues>;
  parameterFields: readonly AuditTemplateFieldConfig[];
  layout?: AuditTemplateLayout;
  /** "fixed0to4" (Factory) locks the rubric and shows weight / thresholds. */
  scoreMode?: AuditTemplateScoreMode;
  onSubmit: FormEventHandler<HTMLFormElement>;
  disabled?: boolean;
  /** Turns on the optional "Reference image" field for each parameter. */
  onUploadReferencePhoto?: AuditTemplatePhotoUploader;
};

export default function AuditTemplateBuildStep({
  form,
  parameterFields,
  layout = "sections",
  scoreMode = "flexible",
  onSubmit,
  disabled = false,
  onUploadReferencePhoto,
}: Props) {
  const { control, formState } = form;
  const isFlat = layout === "flat";

  const { fields, append, remove, move } = useFieldArray({
    control,
    name: "sections",
    keyName: "fieldKey",
  });

  // Section drag-and-drop only applies to "sections" layout (Factory).
  // Dealer's "flat" layout always holds a single hidden section, so this
  // sensor/context setup never mounts for it.
  const sensors = useReorderSensors();
  const sectionIds = fields.map((field) => field.fieldKey);

  const handleSectionDragEnd = (event: DragEndEvent) => {
    const reorder = resolveDragReorder(event, sectionIds);
    if (reorder) move(reorder.fromIndex, reorder.toIndex);
  };

  const sectionsError = getArrayErrorMessage(formState.errors.sections);

  // Flat layout shows one continuous parameter list. The form model still
  // holds a single implicit section, so the mappers and payloads are
  // unchanged; any extra legacy sections are merged by the module mapper.
  const visibleFields = isFlat ? fields.slice(0, 1) : fields;

  const sectionCards = visibleFields.map((field, sectionIndex) =>
    isFlat ? (
      <AuditTemplateSectionCard
        key={field.fieldKey}
        sectionIndex={sectionIndex}
        sectionCount={fields.length}
        parameterFields={parameterFields}
        layout={layout}
        scoreMode={scoreMode}
        disabled={disabled}
        onUploadReferencePhoto={onUploadReferencePhoto}
        onRemove={remove}
        onMove={move}
      />
    ) : (
      <AuditTemplateSortableItem
        key={field.fieldKey}
        id={field.fieldKey}
        disabled={disabled}
      >
        {(dragHandle) => (
          <AuditTemplateSectionCard
            sectionIndex={sectionIndex}
            sectionCount={fields.length}
            parameterFields={parameterFields}
            layout={layout}
            scoreMode={scoreMode}
            disabled={disabled}
            onUploadReferencePhoto={onUploadReferencePhoto}
            onRemove={remove}
            onMove={move}
            dragHandle={
              <AuditTemplateDragHandle
                {...dragHandle}
                label={`Drag to reorder section ${sectionIndex + 1}`}
                disabled={disabled}
              />
            }
          />
        )}
      </AuditTemplateSortableItem>
    ),
  );

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={onSubmit} aria-label="Build checklist">
        <div className="space-y-4">
          {isFlat ? (
            sectionCards
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleSectionDragEnd}
            >
              <SortableContext
                items={sectionIds}
                strategy={verticalListSortingStrategy}
              >
                {sectionCards}
              </SortableContext>
            </DndContext>
          )}

          {sectionsError ? (
            <p className="form-error-text" role="alert">
              {sectionsError}
            </p>
          ) : null}

          {!isFlat ? (
            <Button
              text="Add another section"
              variant="outline"
              Icon={Plus}
              className="w-full border-dashed"
              disabled={disabled}
              onClick={() =>
                append(createEmptySection(parameterFields, scoreMode))
              }
            />
          ) : null}
        </div>
      </form>
    </FormProvider>
  );
}
