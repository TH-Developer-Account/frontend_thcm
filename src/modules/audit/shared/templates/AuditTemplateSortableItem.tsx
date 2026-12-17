// modules/audit/shared/templates/AuditTemplateSortableItem.tsx
//
// Shared drag-and-drop plumbing for the "sections" layout (Factory) builder
// only. Dealer's "flat" layout never renders these — its parameter rows
// have no reorder control at all today (only duplicate/delete), so nothing
// here changes anything for Dealer.
//
// One file holds the three bits every sortable list in this builder needs,
// so section reordering (AuditTemplateBuildStep) and parameter reordering
// (AuditTemplateSectionCard) don't each reimplement them:
//   • useReorderSensors   — pointer + keyboard sensors, shared config
//   • resolveDragReorder  — DragEndEvent → { fromIndex, toIndex } | null
//   • AuditTemplateSortableItem — the draggable wrapper (ref/transform/style)
//   • AuditTemplateDragHandle   — the grip handle button, wired to dnd-kit
import type { ReactNode } from "react";
import { GripVertical } from "lucide-react";
import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  sortableKeyboardCoordinates,
  useSortable,
  type UseSortableArguments,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

/** Pointer needs a small move before a drag starts, so a click still clicks. */
export function useReorderSensors() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
}

/**
 * Turns a dnd-kit drag-end event into the two indices react-hook-form's
 * `move(fromIndex, toIndex)` wants — or null when nothing moved (dropped on
 * itself, or dropped outside any sortable target).
 */
export function resolveDragReorder(
  event: DragEndEvent,
  ids: readonly string[],
): { fromIndex: number; toIndex: number } | null {
  const { active, over } = event;
  if (!over || active.id === over.id) return null;

  const fromIndex = ids.indexOf(String(active.id));
  const toIndex = ids.indexOf(String(over.id));
  if (fromIndex === -1 || toIndex === -1) return null;

  return { fromIndex, toIndex };
}

type DragHandleRenderProps = Pick<
  ReturnType<typeof useSortable>,
  "attributes" | "listeners"
>;

type SortableItemProps = {
  id: UseSortableArguments["id"];
  disabled?: boolean;
  children: (dragHandle: DragHandleRenderProps) => ReactNode;
};

/**
 * Wraps one row of a sortable list. The row's own content decides where the
 * drag handle appears — this only supplies the ref/transform/style dnd-kit
 * needs and hands the handle's attributes/listeners back to the caller,
 * so the handle can sit anywhere in that row's layout (a corner icon, a
 * header button, wherever fits) instead of being forced into a fixed slot.
 */
export function AuditTemplateSortableItem({
  id,
  disabled = false,
  children,
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "relative z-10 opacity-90" : undefined}
    >
      {children({ attributes, listeners })}
    </div>
  );
}

type DragHandleProps = DragHandleRenderProps & {
  label: string;
  disabled?: boolean;
};

/** The grip icon itself — a plain button so dnd-kit's own key/pointer handlers are never shadowed by another component's click handling. */
export function AuditTemplateDragHandle({
  attributes,
  listeners,
  label,
  disabled = false,
}: DragHandleProps) {
  return (
    <button
      type="button"
      {...attributes}
      {...listeners}
      aria-label={label}
      disabled={disabled}
      className="grid size-7 shrink-0 touch-none place-items-center rounded-md text-(--color-text-secondary) hover:bg-(--color-bg-surface-hover) active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
      style={{ cursor: disabled ? undefined : "grab" }}
    >
      <GripVertical size={16} aria-hidden="true" />
    </button>
  );
}
