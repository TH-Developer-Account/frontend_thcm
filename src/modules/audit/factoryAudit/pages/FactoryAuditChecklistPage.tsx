// modules/audit/factoryAudit/pages/FactoryAuditChecklistPage.tsx
//
// One assignment's checklist: sections of checkpoints, overall progress,
// and Submit. Self-assessment only — no reviewer column, no clarification
// banner, no finalize/approval flow (none of that exists for this pass;
// see factory-execution.mappers.ts's header comment). Deliberately
// simpler than DealerAuditChecklistPage.tsx, which branches across
// dealer/reviewer/read-only workspaces this module doesn't have yet.

import { Link, useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import {
  flattenChecklistItems,
  getChecklistProgress,
} from "../../shared/execution/audit-execution.utils.ts";
import AuditProgressSummary from "../../shared/execution/components/AuditProgressSummary";
import ChecklistItemList from "../../shared/execution/components/ChecklistItemList";
import { factoryAuditContent as content } from "../content/factory-audit.content.ts";
import { FACTORY_AUDIT_ROUTES } from "../factory-audit.routes.ts";
import {
  useFactoryAssignmentChecklist,
  useSubmitFactoryAssignment,
} from "../hooks/useFactoryAuditAssignments.ts";
import {
  PageEmpty,
  PageError,
  PageLoading,
} from "../components/FactoryAuditPageStates";

const text = content.ui.checklist;

export default function FactoryAuditChecklistPage() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const checklistQuery = useFactoryAssignmentChecklist(assignmentId);
  const { isSubmitting, submit } = useSubmitFactoryAssignment(
    assignmentId ?? "",
  );

  const checklist = checklistQuery.data;
  const items = checklist ? flattenChecklistItems(checklist.sections) : [];
  const progress = getChecklistProgress(items);
  const isSubmitted = checklist?.assignmentStatus === "SUBMITTED";
  const allComplete =
    items.length > 0 && items.every((item) => item.self.isComplete);

  const handleSubmit = async () => {
    const submitted = await submit();
    if (submitted) navigate(FACTORY_AUDIT_ROUTES.assignments.list);
  };

  return (
    <PageSectionLayout>
      <PageHeader
        headerText={checklist?.vendorName ?? ""}
        subtitleText={checklist?.vendorCode}
      />

      {checklistQuery.isLoading ? <PageLoading /> : null}
      {checklistQuery.isError ? (
        <PageError onRetry={() => checklistQuery.refetch()} />
      ) : null}

      {checklist ? (
        <>
          {isSubmitted ? (
            <Alert
              variant="success"
              type="banner"
              title={text.submittedBanner}
            />
          ) : null}

          <Card variant="outlined">
            <AuditProgressSummary
              label="Checklist progress"
              progress={progress}
            />
          </Card>

          {items.length === 0 ? (
            <PageEmpty title="Nothing to score" />
          ) : (
            <ChecklistItemList
              sections={checklist.sections}
              showReviewer={false}
              renderLink={(item, className, children) => (
                <Link
                  to={FACTORY_AUDIT_ROUTES.assignments.item(
                    assignmentId ?? "",
                    item.id,
                  )}
                  className={className}
                >
                  {children}
                </Link>
              )}
            />
          )}

          {!isSubmitted ? (
            <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3">
              {!allComplete ? (
                <p className="text-xs text-fg-secondary">
                  {text.submitIncompleteHint}
                </p>
              ) : (
                <span />
              )}
              <Button
                appearance="cta"
                disabled={!allComplete || isSubmitting}
                loading={isSubmitting}
                onClick={handleSubmit}
                text={text.submitAction}
              />
            </div>
          ) : null}
        </>
      ) : null}
    </PageSectionLayout>
  );
}
