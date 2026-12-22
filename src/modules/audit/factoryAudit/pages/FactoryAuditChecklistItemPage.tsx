// modules/audit/factoryAudit/pages/FactoryAuditChecklistItemPage.tsx
//
// One checkpoint at a time: score, remarks, evidence. Self-assessment
// only — this module has no reviewer/clarification workspace split (see
// factory-execution.mappers.ts's header comment), so unlike
// DealerAuditChecklistItemPage.tsx there is exactly one mode here, not
// several branching on permissions.
//
// "Save & Next" persists this checkpoint's score immediately (PATCH
// .../scores — see useFactoryAuditAssignments.ts) rather than holding it
// in an unsent draft until a review-summary submit, because there is no
// review-summary step in this pass: Submit (on the checklist page) only
// locks in what has already been saved checkpoint by checkpoint.

import { useNavigate, useParams } from "react-router-dom";

import Button from "../../../../components/common/Button";
import { factoryAuditContent as content } from "../content/factory-audit.content.ts";
import { FACTORY_AUDIT_ROUTES } from "../factory-audit.routes.ts";
import {
  flattenChecklistItems,
  getChecklistProgress,
  getItemNeighbours,
  type ChecklistProgress,
} from "../../shared/execution/audit-execution.utils.ts";
import type { AuditChecklistItem } from "../../shared/execution/audit-execution.types.ts";
import ChecklistItemShell, {
  type ItemNavigationTarget,
} from "../../shared/execution/components/ChecklistItemShell";
import SelfAssessmentForm from "../../shared/execution/components/SelfAssessmentForm";
import { useFactoryAssignmentChecklist } from "../hooks/useFactoryAuditAssignments.ts";
import { useFactoryChecklistItemDraft } from "../hooks/useFactoryChecklistItemDraft.ts";
import {
  PageError,
  PageLoading,
  PageNoAccess,
} from "../components/FactoryAuditPageStates";

const text = content.ui.itemPage;

export default function FactoryAuditChecklistItemPage() {
  const { assignmentId, checkpointId } = useParams<{
    assignmentId: string;
    checkpointId: string;
  }>();
  const navigate = useNavigate();
  const checklistQuery = useFactoryAssignmentChecklist(assignmentId);
  const checklist = checklistQuery.data;

  if (checklistQuery.isLoading) return <PageLoading />;
  if (checklistQuery.isError) {
    return <PageError onRetry={() => checklistQuery.refetch()} />;
  }
  if (!checklist || !assignmentId || !checkpointId) {
    return <PageNoAccess />;
  }

  const items = flattenChecklistItems(checklist.sections);
  const item = items.find((candidate) => candidate.id === checkpointId);
  if (!item) return <PageNoAccess />;

  const { index, total, previous, next } = getItemNeighbours(items, item.id);
  const progress = getChecklistProgress(items);
  const isSubmitted = checklist.assignmentStatus === "SUBMITTED";

  return (
    <FactoryChecklistItemWorkspace
      assignmentId={assignmentId}
      item={item}
      index={index}
      total={total}
      previousId={previous?.id ?? null}
      nextId={next?.id ?? null}
      progress={progress}
      editable={!isSubmitted}
      onBackToList={() =>
        navigate(FACTORY_AUDIT_ROUTES.assignments.checklist(assignmentId))
      }
    />
  );
}

function FactoryChecklistItemWorkspace({
  assignmentId,
  item,
  index,
  total,
  previousId,
  nextId,
  progress,
  editable,
  onBackToList,
}: {
  assignmentId: string;
  item: AuditChecklistItem;
  index: number;
  total: number;
  previousId: string | null;
  nextId: string | null;
  progress: ChecklistProgress;
  editable: boolean;
  onBackToList: () => void;
}) {
  const navigate = useNavigate();
  const { draft, uploader, save, isSaving } = useFactoryChecklistItemDraft({
    assignmentId,
    item,
  });

  const goTo = (target: ItemNavigationTarget) => {
    if (target === "list") return onBackToList();
    const targetId = target === "next" ? nextId : previousId;
    if (!targetId) return;
    navigate(FACTORY_AUDIT_ROUTES.assignments.item(assignmentId, targetId));
  };

  const handleSaveAndNext = async () => {
    const saved = await save();
    if (saved) goTo(nextId ? "next" : "list");
  };

  return (
    <ChecklistItemShell
      heading={item.sectionName}
      subheading={`${index + 1} / ${total}`}
      item={item}
      index={index}
      total={total}
      hasPrevious={Boolean(previousId)}
      hasNext={Boolean(nextId)}
      progress={progress}
      progressLabel="Checklist progress"
      isBusy={isSaving}
      onNavigate={goTo}
      footerActions={
        editable ? (
          <Button
            appearance="standard"
            variant="brand"
            loading={isSaving}
            disabled={draft.values.score == null}
            onClick={handleSaveAndNext}
            text={nextId ? text.saveAndNext : text.save}
          />
        ) : null
      }
    >
      <SelfAssessmentForm
        item={item}
        draft={draft}
        uploader={uploader}
        editable={editable}
      />
    </ChecklistItemShell>
  );
}
