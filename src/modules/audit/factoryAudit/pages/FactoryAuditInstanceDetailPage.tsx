// modules/audit/factoryAudit/pages/FactoryAuditInstanceDetailPage.tsx
//
// Reviewer surface for one Factory Audit instance: per-auditor progress,
// the cross-auditor score comparison, finalize, flag/unflag, and submit
// for approval — the full chain through submit-for-approval (no auditor-
// side revise window this pass — see useFactoryAuditAssignments.ts's own
// scope note for the self-assessment side of that same decision).
//
// Viewable by canReview OR canManageTemplates (route-gated — see
// FactoryAuditRoutes.tsx's guardedReviewer), but the action buttons below
// are further restricted to canReview alone: an admin who only holds
// canManageTemplates can look at progress/results, not finalize or submit.
//
// The backend's progress/comparison GET routes accept either the Admin or
// the Review module grant (factoryAudit.routes.ts's authorizeAdminOrReview),
// so a Reviewer-only user without the Admin grant can both see this page's
// action buttons and read the data they need.

import { useMemo } from "react";
import { useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import ApprovalActionsBar from "../../../../components/ui/ApprovalActionsBar";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { useAuth } from "../../../../context/Auth/useAuth";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import {
  ApprovalWorkflowSection,
  getWorkflowApproverData,
} from "../../../workflows";
import { factoryAuditContent as content } from "../content/factory-audit.content.ts";
import { useFactoryAuditAccess } from "../hooks/useFactoryAuditAccess.ts";
import { useFactoryChecklistTemplate } from "../hooks/useFactoryChecklistTemplateEditor.ts";
import {
  useApproveFactoryAuditInstance,
  useClarifyFactoryAuditInstance,
  useFactoryAuditInstanceDetail,
  useFactoryAuditReport,
  useFactoryAuditRoundComparison,
  useFactoryAuditRoundProgress,
  useFinalizeFactoryAuditRound,
  useFlagFactoryAuditCheckpoint,
  useRejectFactoryAuditInstance,
  useResubmitFactoryAuditInstance,
  useSubmitFactoryAuditForApproval,
  useUnflagFactoryAuditCheckpoint,
} from "../hooks/useFactoryAuditReview.ts";
import {
  mapComparisonRows,
  mapRoundProgressResponse,
} from "../utils/factory-review.mappers.ts";
import FactoryAuditProgressList from "../components/FactoryAuditProgressList";
import FactoryAuditScoreComparisonTable from "../components/FactoryAuditScoreComparisonTable";
import {
  PageEmpty,
  PageError,
  PageLoading,
} from "../components/FactoryAuditPageStates";

const text = content.ui.instanceDetail;

export default function FactoryAuditInstanceDetailPage() {
  const { instanceId } = useParams<{ instanceId: string }>();
  const id = instanceId ?? "";

  // useFactoryAuditAccess() returns the flat permissions object itself,
  // not a session wrapper — destructuring `{ permissions }` from it was
  // the bug (that shape belongs to useFactoryAuditSession() instead).
  const permissions = useFactoryAuditAccess();
  const { user: currentUser } = useAuth();

  const instanceQuery = useFactoryAuditInstanceDetail(id);
  const progressQuery = useFactoryAuditRoundProgress(id);
  const comparisonQuery = useFactoryAuditRoundComparison(id);
  const templateQuery = useFactoryChecklistTemplate(
    instanceQuery.data?.templateId,
  );

  const { isFinalizing, finalize } = useFinalizeFactoryAuditRound(id);
  const { isFlagging, flag } = useFlagFactoryAuditCheckpoint(id);
  const { isUnflagging, unflag } = useUnflagFactoryAuditCheckpoint(id);
  const { isSubmitting, submitForApproval } =
    useSubmitFactoryAuditForApproval(id);
  const { isApproving, approve } = useApproveFactoryAuditInstance(id);
  const { isRejecting, reject } = useRejectFactoryAuditInstance(id);
  const { isClarifying, clarify } = useClarifyFactoryAuditInstance(id);
  const { isResubmitting, resubmit } = useResubmitFactoryAuditInstance(id);

  const instance = instanceQuery.data;

  // No stage is IN_PROGRESS right after a clarify — the next iteration's
  // stages are a PENDING draft until the initiator resubmits (see
  // workflow.controller.ts's clarifyStageController). That's the signal
  // this page uses to show "resubmit" instead of an approve/reject/clarify
  // decision bar.
  const awaitingResubmit = Boolean(
    instance?.activeWorkflow &&
    !instance.activeWorkflow.stages.some(
      (stage) => stage.status === "IN_PROGRESS",
    ),
  );

  const workflowData = useMemo(
    () => getWorkflowApproverData(instance?.activeWorkflow, currentUser),
    [instance?.activeWorkflow, currentUser],
  );

  const reportQuery = useFactoryAuditReport(
    id,
    Boolean(instance?.activeWorkflow),
  );

  const progressRows = useMemo(
    () => (progressQuery.data ?? []).map(mapRoundProgressResponse),
    [progressQuery.data],
  );

  const auditors = useMemo(
    () =>
      progressRows.map((row) => ({
        assignmentId: row.assignmentId,
        auditorName: row.auditorName,
      })),
    [progressRows],
  );

  const comparisonRows = useMemo(() => {
    if (!comparisonQuery.data || !templateQuery.data || !instance) return [];
    return mapComparisonRows(
      comparisonQuery.data,
      templateQuery.data,
      instance.results,
    );
  }, [comparisonQuery.data, templateQuery.data, instance]);

  // Reassigned-away assignments stay in the progress list as audit trail
  // (see factoryAudit.services.ts's getFactoryAuditRoundProgress — it
  // doesn't filter them) but they never submit again, so they're excluded
  // here: otherwise one old reassigned row would permanently block the
  // "everyone's submitted" hint even after its replacement submits. This
  // is only a client-side enable/disable hint — the backend's own
  // assignmentsAllSubmitted check is the real gate on finalize.
  const allSubmitted =
    progressRows.length > 0 &&
    progressRows
      .filter((row) => row.status !== "REASSIGNED")
      .every((row) => row.status === "SUBMITTED");

  const isLoading = instanceQuery.isLoading;
  const isError = instanceQuery.isError;

  const handleFinalize = async () => {
    await finalize();
  };

  const handleSubmitForApproval = async () => {
    await submitForApproval();
  };

  const currentStageId = workflowData.currentStage?.id;

  const handleApprove = async (reason: string) => {
    if (!currentStageId) return;
    await approve(currentStageId, reason);
  };

  const handleReject = async (reason: string) => {
    if (!currentStageId) return;
    await reject(currentStageId, reason);
  };

  const handleClarify = async (reason: string) => {
    if (!currentStageId) return;
    await clarify(currentStageId, reason);
  };

  const handleResubmit = async () => {
    if (!instance?.activeWorkflow) return;
    await resubmit(instance.activeWorkflow.id);
  };

  return (
    <PageSectionLayout className="factory-audit-page">
      <PageHeader
        headerText={instance?.vendorName ?? ""}
        subtitleText={instance?.templateName}
      />

      {isLoading ? <PageLoading /> : null}
      {isError ? <PageError onRetry={() => instanceQuery.refetch()} /> : null}

      {instance ? (
        <div className="flex flex-col gap-4">
          {instance.isFinalized ? (
            <Alert
              variant="success"
              type="banner"
              title={text.finalizedBanner}
            />
          ) : null}

          {instance.activeWorkflow ? (
            <>
              <Alert
                variant="info"
                type="banner"
                title={text.submittedBanner}
              />
              <Card variant="outlined" padding="compact">
                <h2 className="mb-2 text-body-sm font-medium text-(--color-text-primary)">
                  {text.approvalTitle}
                </h2>
                <ApprovalWorkflowSection
                  stages={instance.activeWorkflow.stages}
                  currentStageOrder={instance.activeWorkflow.currentStage}
                />
                {reportQuery.data ? (
                  <Button
                    type="button"
                    text="Download Report"
                    size="sm"
                    appearance="standard"
                    variant="outline"
                    onClick={() =>
                      window.open(
                        reportQuery.data,
                        "_blank",
                        "noopener,noreferrer",
                      )
                    }
                  />
                ) : null}
              </Card>

              {awaitingResubmit ? (
                permissions.canReview ? (
                  <Card variant="outlined" padding="compact">
                    <p className="mb-2 text-body-xs text-(--color-text-secondary)">
                      Sent back for clarification — review the report above, add
                      your comment, then resubmit for approval.
                    </p>
                    <Button
                      type="button"
                      appearance="standard"
                      variant="brand"
                      disabled={isResubmitting}
                      loading={isResubmitting}
                      onClick={() => void handleResubmit()}
                      text="Resubmit for Approval"
                    />
                  </Card>
                ) : null
              ) : workflowData.canActNow ? (
                <ApprovalActionsBar
                  variant="approver"
                  layout="card"
                  canApprove
                  canReject
                  canClarify
                  onApprove={handleApprove}
                  onReject={handleReject}
                  onClarify={handleClarify}
                  loading={isApproving || isRejecting || isClarifying}
                  showBack={false}
                />
              ) : null}
            </>
          ) : null}

          <Card variant="outlined" padding="compact">
            <h2 className="mb-2 text-body-sm font-medium text-(--color-text-primary)">
              {text.progressTitle}
            </h2>
            {progressQuery.isLoading ? (
              <PageLoading />
            ) : (
              <FactoryAuditProgressList rows={progressRows} />
            )}
          </Card>

          <Card variant="outlined" padding="compact">
            <h2 className="mb-2 text-body-sm font-medium text-(--color-text-primary)">
              {text.comparisonTitle}
            </h2>
            {comparisonQuery.isLoading || templateQuery.isLoading ? (
              <PageLoading />
            ) : comparisonRows.length === 0 ? (
              <PageEmpty title={text.noCheckpointsEmptyTitle} />
            ) : (
              <FactoryAuditScoreComparisonTable
                rows={comparisonRows}
                auditors={auditors}
                isFinalized={instance.isFinalized}
                canReview={permissions.canReview}
                onFlag={flag}
                onUnflag={unflag}
                isFlagging={isFlagging}
                isUnflagging={isUnflagging}
              />
            )}
          </Card>

          {permissions.canReview ? (
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              {!instance.isFinalized ? (
                <>
                  <Button
                    type="button"
                    appearance="standard"
                    variant="brand"
                    disabled={!allSubmitted || isFinalizing}
                    loading={isFinalizing}
                    onClick={() => void handleFinalize()}
                    text={text.finalizeAction}
                  />
                  {!allSubmitted ? (
                    <p className="text-body-xs text-(--color-text-secondary)">
                      {text.finalizeIncompleteHint}
                    </p>
                  ) : null}
                </>
              ) : !instance.activeWorkflow ? (
                <Button
                  type="button"
                  appearance="standard"
                  variant="brand"
                  disabled={isSubmitting}
                  loading={isSubmitting}
                  onClick={() => void handleSubmitForApproval()}
                  text={text.submitForApprovalAction}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </PageSectionLayout>
  );
}
