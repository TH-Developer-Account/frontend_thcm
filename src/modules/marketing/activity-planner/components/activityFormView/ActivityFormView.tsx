// components/activityFormView/ActivityFormView.tsx
// EPC detail ("view") page body: header + tabs, one card per tab,
// side column (audit trail, then ALL action cards).
//
// Layout (header / main / side) comes from DetailPageLayout; this file only
// decides WHAT goes into each section.
//
// Rules:
//   • No collapsible sections — every tab is ONE card.
//   • Comments live in their own tab (after submission); the right-hand side
//     column holds the Audit Trail (takes the remaining height) and, below
//     it, the action cards.
//   • EPC Info renders ActivityDetailsSection (same as the stepper).
//   • Export menu is commented out for now (search "EXPORT (disabled)").
//   • Adding CRF / EPF and Final Submit live in the stepper (no Create
//     buttons here, no Review tab).
//   • Where the actions live (one rule):
//       PROPOSER actions (Close EPC, Submit clarified / deviation changes)
//                          → side column, proposer variant of the same bar
//       APPROVER actions (Approve / Send for Clarification)
//                          → ApprovalActionsBar (layout="card") in the side column
//       VALIDATOR actions (Validate report / Send report for clarification)
//                          → same card, side column
//   • Editing existing forms:
//       not submitted → the proposer can edit EPC / CRF / EPF freely
//                       (ActivityPlannerPage shows the "Not submitted" banner)
//       submitted     → existing permissions (edit via clarification)
import { useState, type ComponentProps, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  // FileDown, // EXPORT (disabled)
  // FileSpreadsheet, // EXPORT (disabled)
  GitBranch,
  History,
  Pencil,
  TriangleAlert,
  Truck,
} from "lucide-react";

// EXPORT (disabled)
// import ActionMenu, {
// 	type ActionMenuItem,
// } from "../../../../../components/common/ActionMenu";
import { EPC_LISTING_PATH } from "../../utils/constant";
import { Badge } from "../../../../../components/common/Badge";
import Button from "../../../../../components/common/Button";
import Card from "../../../../../components/common/Card";
import NavigateButton from "../../../../../components/common/NavigateButton";
import { TabsBar } from "../../../../../components/common/TabsBar";
import type { TabItem } from "../../../../../components/common/common.types";
import FormHeader from "../../../../../components/ui/FormHeader";
import DetailPageLayout from "../../../../../layout/DetailPageLayout";
import { AuditLogSection } from "../../../../../components/ui/audit";
import { CommentsSection } from "../../../../../components/ui/comments";
import { ReasonActionModal } from "../../../../../components/ui/ReasonActionModal";
import { ApprovalWorkflowSection } from "../../../../workflows";
import { EventOutcome } from "../../forms/EventOutcome/EventOutcome";
import { EventReportSection } from "../../forms/EventReport/EventReportSection";
import { getEventReportSectionState } from "../../forms/EventReport/eventReport.logic";
import EpcForm from "../../forms/EPC/EpcForm";
import ActivityDetailsSection from "./ActivityDetailsSection";
import ApprovalActionsBar from "../../../../../components/ui/ApprovalActionsBar";
import { CrfOrderSection, CrfSection, isCrfOrderActive } from "../../../crf";
import EpfSection from "../../forms/EPF/EpfSection";
import type { ActivityPlannerController } from "../../hooks/useActivityPlanner";
import {
  activityPlannerAuditApi,
  activityPlannerCommentApi,
} from "../../api/epc.api";
import { EVENT_PROPOSAL_SUBJECT_TYPE } from "../../queries/epc.queries";
import { isEpcSubmitted } from "../../forms/EPC/epc.utils";

/* ========================================================================== */
/*                                    Tabs                                    */
/* ========================================================================== */

type ActivityTab =
  | "epc"
  | "crf"
  | "epf"
  | "approval"
  | "comments"
  | "outcome"
  | "report"
  | "deviation"
  | "tracking";

/** Full tab order. Conditional tabs are filtered out at render time. */
const ACTIVITY_TABS: readonly TabItem<ActivityTab>[] = [
  { value: "epc", label: "EPC Info" },
  { value: "crf", label: "CRF" },
  { value: "tracking", label: "Souvenir Order" },
  { value: "epf", label: "EPF Info" },
  { value: "approval", label: "Approval Workflow" },
  { value: "comments", label: "Comments" },
  { value: "outcome", label: "Event Outcome" },
  { value: "report", label: "Event Report" },
  { value: "deviation", label: "Deviation" },
];

const TAB_TITLES: Record<ActivityTab, string> = {
  epc: "EPC Information",
  crf: "CRF Details",
  epf: "EPF Information",
  approval: "Approval Workflow",
  comments: "Comments",
  outcome: "Event Outcome",
  report: "Event Report",
  deviation: "Post-report Outcome & Deviation",
  tracking: "Souvenir Order",
};

/** Which tab owns each editable section — used to jump there when editing starts. */
const EDIT_SECTION_TAB: Record<"epc" | "epf" | "crf", ActivityTab> = {
  epc: "epc",
  epf: "epf",
  crf: "crf",
};

const TabEmptyState = ({
  Icon,
  title,
  description,
}: {
  Icon: typeof Truck;
  title: string;
  description: ReactNode;
}) => (
  <div className="activity-form-view-empty">
    <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
    <p className="activity-form-view-empty-title">{title}</p>
    <p className="activity-form-view-empty-description">{description}</p>
  </div>
);

/* ========================================================================== */
/*                                  Component                                 */
/* ========================================================================== */

/**
 * Event report wiring owned by the page (report query, generation watcher,
 * builder mode). Typed off EventReportSection so the two never drift.
 */
export type EventReportController = Pick<
  ComponentProps<typeof EventReportSection>,
  | "report"
  | "isValidating"
  | "onOpenReportBuilder"
  | "onDownload"
  | "onValidateReport"
>;

type ActivityFormViewProps = {
  activity: ActivityPlannerController;
  eventReport: EventReportController;
};

/** Router state the EPC listing sends to open a tab directly (e.g. "Souvenir Order"). */
export type ActivityFormViewLocationState = {
  openTab?: "order" | "report";
} | null;

const ActivityFormView = ({ activity, eventReport }: ActivityFormViewProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ActivityTab>(() =>
    (location.state as ActivityFormViewLocationState)?.openTab === "order"
      ? "tracking"
      : "epc",
  );

  const {
    epcData,
    permissions,
    proposerName,
    currentUserId,
    workspaceId,
    appId,
    eventStatus,
    editingSection,
    startEditing,
    cancelEditing,
    finishEditing,
    handleCreatedEpc,
    workflowStages,
    deviationPreviewStages,
    workflowData,
    commentContext,
    canComment,
    commentsRefreshKey,
    reasonModal,
    closeReasonModal,
    handleReasonConfirm,
    handleApproveWorkflow,
    handleClarifyWorkflow,
    handleDeviationPreviewSuccess,
    handleCloseEPC,
    isClosingEPC,
    // EXPORT (disabled)
    // isPreparingPdf,
    // isDownloadingPdf,
    // isExportingExcel,
    // handleDownloadPdf,
    // handleExport,
    isSubmittingClarifiedUpdate,
    submitClarifiedUpdate,
    isSubmittingDeviationUpdate,
    submitDeviationUpdate,
    handleRefresh,
    handleClarifyReport,
    isClarifyingReport,
  } = activity;

  if (!epcData) {
    return (
      <EpcForm
        mode="create"
        onSuccess={handleCreatedEpc}
        onCancel={() => navigate(EPC_LISTING_PATH)}
      />
    );
  }

  const title = epcData.event_name?.title || "Activity Planning Calendar";
  const proposalNumber = epcData.proposal_number || "--";
  const status = epcData.status || "IN_PROGRESS";
  const hasCrfLineItems = Boolean(epcData.crf?.items?.length);
  const hasEpf = Boolean(epcData.epf);
  const workflowStarted = isEpcSubmitted(epcData);

  /** Before submission the proposer owns the EPC and can edit every saved form. */
  const canEditBeforeSubmit =
    !workflowStarted && Boolean(permissions.isProposer);

  /** Stage 1 of the live workflow has at least one approval → proposer edits are locked. */
  const firstStageHasApproval = Boolean(
    epcData.activeWorkflow?.stages?.some(
      (stage) =>
        stage.stageOrder === 1 &&
        stage.approvals?.some(
          (approval) => String(approval.status).toUpperCase() === "APPROVED",
        ),
    ),
  );

  const canEditAfterSubmit = !firstStageHasApproval;

  const canEditEpc =
    canEditBeforeSubmit || (permissions.canEditEpc && canEditAfterSubmit);
  const canEditCrf =
    hasCrfLineItems &&
    (canEditBeforeSubmit || (permissions.canEditCrf && canEditAfterSubmit));
  const canEditEpf =
    hasEpf &&
    (canEditBeforeSubmit || (permissions.canEditEpf && canEditAfterSubmit));

  /** Audit needs a workflow context (approvalId) → only once submitted. */
  const showSidePanels = workflowStarted && editingSection !== "epf";

  /**
   * The approver's decision card lives in the side column. It follows the
   * approver's ability to act, NOT showSidePanels — so Approve / Clarify can
   * never disappear just because the audit panel is hidden.
   */
  const showDecisionCard = workflowData.canActNow;

  /**
   * Validator's card: only while the event report is SUBMITTED and waiting
   * for them. Never shown together with the approver card (different stages).
   */
  const { isSubmitted: isReportSubmitted, canValidatorValidate } =
    getEventReportSectionState({
      report: eventReport.report,
      isProposer: permissions.isProposer,
      isValidator: permissions.isValidator,
      canCreateReport: permissions.canCreateReport,
    });
  const showValidatorCard =
    !showDecisionCard && Boolean(permissions.isValidator) && isReportSubmitted;

  // showProposerActions is declared further down; mirror its inputs here.
  const hasProposerActions =
    (permissions.canShowCloseEpcAction && !permissions.isClosed) ||
    permissions.isClarifiedPending ||
    permissions.isDeviationPending;

  const showSideColumn =
    showSidePanels ||
    showDecisionCard ||
    showValidatorCard ||
    hasProposerActions;

  /** Conditional tabs only exist when their section applies. */
  const conditionalTabVisibility: Partial<Record<ActivityTab, boolean>> = {
    comments: workflowStarted,
    outcome: permissions.canShowInitialEventOutcome,
    report: permissions.canShowReportSection,
    deviation: permissions.canShowPostReportEventOutcome,
  };

  /**
   * The order tab only exists once the CRF has reached the ordering stage
   * (APPROVED → place order … ORDERED → tracking). Before that — OPEN,
   * CLOSED, or no CRF — there is nothing to place or track, so no tab.
   */
  const orderOpen = isCrfOrderActive(epcData.crf?.status);

  const visibleTabs = ACTIVITY_TABS.filter((tab) =>
    tab.value === "tracking"
      ? orderOpen
      : (conditionalTabVisibility[tab.value] ?? true),
  );

  // If the active tab disappears (status changed after a refresh), fall back to EPC.
  const currentTab: ActivityTab = visibleTabs.some(
    (tab) => tab.value === activeTab,
  )
    ? activeTab
    : "epc";

  /** Start editing and make sure the owning tab is the one on screen. */
  const editSection = (section: keyof typeof EDIT_SECTION_TAB) => {
    setActiveTab(EDIT_SECTION_TAB[section]);
    startEditing(section);
  };

  /* ------------------------------------------------------------------------ */
  /*                          Header actions (view cards)                     */
  /* ------------------------------------------------------------------------ */

  // EXPORT (disabled) — restore these (plus the imports, the destructured
  // handlers above and `{exportMenu}` in renderViewCard) when needed.
  // const exportActions: ActionMenuItem<string>[] = [
  // 	{
  // 		id: "download-pdf",
  // 		label: isPreparingPdf || isDownloadingPdf ? "Downloading…" : "PDF",
  // 		Icon: FileDown,
  // 		onClick: () => void handleDownloadPdf(),
  // 		disabled: isPreparingPdf || isDownloadingPdf,
  // 	},
  // 	{
  // 		id: "export-excel",
  // 		label: isExportingExcel ? "Exporting…" : "Excel",
  // 		Icon: FileSpreadsheet,
  // 		onClick: () => void handleExport(),
  // 		disabled: isExportingExcel,
  // 	},
  // ];
  //
  // const exportMenu = (
  // 	<ActionMenu
  // 		size="xs"
  // 		row={epcData.id}
  // 		actions={exportActions}
  // 		ariaLabel="Activity planner export actions"
  // 		triggerLabel="Export"
  // 		triggerVariant="brand"
  // 	/>
  // );

  /** Edit only — adding forms happens in the stepper. */
  const editButton = (
    section: keyof typeof EDIT_SECTION_TAB,
    label: string,
  ) => (
    <Button
      type="button"
      Icon={Pencil}
      text={label}
      size="sm"
      onClick={() => editSection(section)}
      appearance="standard"
      variant="outline"
    />
  );

  /**
   * Standard view card for a tab: title + [action] (Export is disabled).
   * A render helper, NOT a component declared in here — an inner component
   * would get a new identity every render and remount (wiping form state).
   */
  const renderViewCard = (children: ReactNode, action?: ReactNode) => (
    <Card
      key={currentTab}
      title={TAB_TITLES[currentTab]}
      actions={
        <>
          {action}
          {/* {exportMenu} — EXPORT (disabled) */}
        </>
      }
    >
      {children}
    </Card>
  );

  /* ------------------------------------------------------------------------ */
  /*                            Tab → card                                    */
  /* ------------------------------------------------------------------------ */

  const renderTab = (): ReactNode => {
    switch (currentTab) {
      /* ------------------------------- EPC ------------------------------- */
      case "epc":
        if (editingSection === "epc") {
          return (
            <Card key="epc-edit" title="Edit EPC">
              <ActivityDetailsSection
                epcData={epcData}
                isEditing
                onCancel={cancelEditing}
                onSuccess={finishEditing}
              />
            </Card>
          );
        }

        return renderViewCard(
          <ActivityDetailsSection
            epcData={epcData}
            isEditing={false}
            onCancel={cancelEditing}
            onSuccess={finishEditing}
          />,
          canEditEpc ? editButton("epc", "Edit EPC") : undefined,
        );

      /* ------------------------------- CRF ------------------------------- */
      case "crf":
        if (editingSection === "crf") {
          // CrfSection in edit mode renders CrfForm — a card with its own footer.
          return (
            <CrfSection
              epcData={epcData}
              isEditing
              onCancel={cancelEditing}
              onSuccess={finishEditing}
            />
          );
        }

        return renderViewCard(
          <CrfSection
            epcData={epcData}
            isEditing={false}
            onCancel={cancelEditing}
            onSuccess={finishEditing}
            onGoToOrder={orderOpen ? () => setActiveTab("tracking") : undefined}
          />,
          canEditCrf ? editButton("crf", "Edit CRF") : undefined,
        );

      /* ------------------------------- EPF ------------------------------- */
      case "epf":
        // EpfSection renders the tab's ONE card itself — title, Edit button
        // and the collapsible sections — so it is NOT wrapped in
        // renderViewCard (that would nest a card in a card).
        if (editingSection === "epf") {
          return (
            <EpfSection
              key="epf-edit"
              epcData={epcData}
              isEditing
              onCancel={cancelEditing}
              onSuccess={finishEditing}
              title="Edit EPF"
            />
          );
        }

        return (
          <EpfSection
            key="epf-view"
            epcData={epcData}
            isEditing={false}
            onCancel={cancelEditing}
            onSuccess={finishEditing}
            title={TAB_TITLES.epf}
            actions={canEditEpf ? editButton("epf", "Edit EPF") : undefined}
          />
        );

      /* ------------------------- Approval workflow ----------------------- */
      case "approval":
        return renderViewCard(
          workflowStarted && editingSection !== "epf" ? (
            <div className="activity-form-view-tab-body">
              <ApprovalWorkflowSection
                stages={workflowStages}
                additionalFlows={
                  deviationPreviewStages.length
                    ? [
                        {
                          key: "deviation",
                          title: "Deviation Approval Flow",
                          stages: deviationPreviewStages,
                        },
                      ]
                    : []
                }
              />
            </div>
          ) : (
            <TabEmptyState
              Icon={GitBranch}
              title="Workflow not started"
              description={
                editingSection === "epf"
                  ? "Finish editing the EPF to view the approval workflow."
                  : "The approval workflow starts when the EPC is submitted (Continue to submit, above)."
              }
            />
          ),
        );

      /* ------------------------------ Comments --------------------------- */
      case "comments":
        return renderViewCard(
          <div className="activity-form-view-tab-body comments-borderless">
            <CommentsSection
              subjectType={EVENT_PROPOSAL_SUBJECT_TYPE}
              subjectId={epcData.id}
              currentUserId={currentUserId}
              approvalId={commentContext.approvalId}
              mentionableUsers={commentContext.mentionableUsers}
              ccEmails={commentContext.ccEmails}
              refreshKey={commentsRefreshKey}
              canComment={canComment}
              api={activityPlannerCommentApi}
            />
          </div>,
        );

      /* ------------------------------ Outcome ---------------------------- */
      case "outcome":
        return renderViewCard(
          <EventOutcome eventStatus={eventStatus} epcID={epcData.id} />,
        );

      /* ------------------------------ Report ----------------------------- */
      case "report":
        return renderViewCard(
          <EventReportSection
            report={eventReport.report}
            isProposer={permissions.isProposer}
            isValidator={permissions.isValidator}
            canCreateReport={permissions.canCreateReport}
            isValidating={eventReport.isValidating}
            onOpenReportBuilder={eventReport.onOpenReportBuilder}
            onDownload={eventReport.onDownload}
            onValidateReport={eventReport.onValidateReport}
          />,
        );

      /* ----------------------------- Deviation --------------------------- */
      case "deviation":
        return renderViewCard(
          <div className="flex min-w-0 flex-col gap-4">
            <EventOutcome
              eventStatus={eventStatus}
              epcID={epcData.id}
              workspaceId={workspaceId ?? undefined}
              appId={appId ?? undefined}
              onSuccess={handleRefresh}
              onDeviationPreviewSuccess={handleDeviationPreviewSuccess}
            />

            {/* Show the deviation approval flow right where it was generated. */}
            {deviationPreviewStages.length > 0 && (
              <section className="min-w-0">
                <FormHeader
                  title="Deviation Approval Flow"
                  Icon={TriangleAlert}
                />
                <ApprovalWorkflowSection
                  stages={deviationPreviewStages}
                  additionalFlows={[]}
                />
              </section>
            )}
          </div>,
        );

      /* ------------------------------ Tracking --------------------------- */
      // Dispatches purely on the CRF's own status/permissions — see
      // CrfOrderSection's own header comment. Passes crfId, not
      // epcData.crf itself: the EPC payload's embedded crf summary has
      // no permissions/order (see CrfOrderSection.tsx and core/api.ts's
      // crfKeys.detail doc comment) — CrfOrderSection fetches its own
      // full CRF detail from the id.
      case "tracking":
        return renderViewCard(
          <CrfOrderSection
            crfId={epcData.crf?.id ?? null}
            onRefresh={handleRefresh}
          />,
        );
    }
  };

  /* ------------------------------------------------------------------------ */
  /*                                 Actions                                  */
  /* ------------------------------------------------------------------------ */

  // Proposer "submit" slot: clarified resubmission takes priority over deviation.
  // The hook's submit handlers already toast when the form hasn't been updated yet.
  const resubmit = permissions.isClarifiedPending
    ? {
        label: "Submit clarified changes",
        onSubmit: submitClarifiedUpdate,
        isSubmitting: isSubmittingClarifiedUpdate,
      }
    : permissions.isDeviationPending
      ? {
          label: "Submit deviation changes",
          onSubmit: submitDeviationUpdate,
          isSubmitting: isSubmittingDeviationUpdate,
        }
      : null;

  const canCloseEpc =
    permissions.canShowCloseEpcAction && !permissions.isClosed;

  /** Shared busy flag: any of these running locks the other actions. */
  const actionsBusy =
    isClosingEPC || isSubmittingClarifiedUpdate || isSubmittingDeviationUpdate;

  /** Proposer actions card (side column) — only when there is something to do. */
  const showProposerActions = canCloseEpc || Boolean(resubmit);

  /* ------------------------------------------------------------------------ */
  /*                                  Render                                  */
  /* ------------------------------------------------------------------------ */

  return (
    <>
      {/* className keeps the page-level CSS variables (--dpl-side-offset etc.)
			    scoped to this page, see activity-planner.styles.css. */}
      <DetailPageLayout className="activity-form-view">
        {/* ── Header: back + title (left) · tabs (right) ── */}
        <DetailPageLayout.Header
          back={<NavigateButton direction="back" />}
          title={title}
          badge={<Badge status={status} />}
          subtitle={
            <>
              {proposerName || "--"}
              {proposalNumber !== "--" && <> · {proposalNumber}</>}
            </>
          }
        >
          <TabsBar<ActivityTab>
            items={visibleTabs}
            active={currentTab}
            onChange={setActiveTab}
            variant="underline"
            ariaLabel="Activity sections"
          />
        </DetailPageLayout.Header>

        <DetailPageLayout.Body>
          {/* ── Main: the active tab's card ── */}
          <DetailPageLayout.Main>{renderTab()}</DetailPageLayout.Main>

          {/* ── Side: audit trail, then ALL action cards ── */}
          {showSideColumn && (
            <DetailPageLayout.Side label="Decision and audit trail">
              {/* Audit trail only — comments live in the Comments tab.
							    No h-full utilities here: they override the sticky	*/}
              {showSidePanels && (
                <Card
                  className="activity-form-view-panel activity-form-view-panel--audit"
                  accordion
                  defaultExpanded
                  title={
                    <span className="activity-form-view-panel-title">
                      <History size={15} aria-hidden="true" />
                      Audit Trail
                    </span>
                  }
                  padding="none"
                  bodyClassName="activity-form-view-panel-body"
                >
                  <AuditLogSection
                    subjectType={EVENT_PROPOSAL_SUBJECT_TYPE}
                    subjectId={epcData.id}
                    entityName="event proposal"
                    refreshKey={commentsRefreshKey}
                    api={activityPlannerAuditApi}
                  />
                </Card>
              )}

              {/* ALL actions live BELOW the audit trail. */}
              {/* Approver only, and only while they can act on this stage. */}
              {showDecisionCard && (
                <ApprovalActionsBar
                  variant="approver"
                  layout="card"
                  showBack={false}
                  canApprove={workflowData.canActNow}
                  canClarify={workflowData.canActNow}
                  onApprove={(reason) => handleApproveWorkflow(reason)}
                  onClarify={(reason) => handleClarifyWorkflow(reason)}
                  loading={actionsBusy}
                />
              )}

              {/* Validator only, while the submitted report awaits them. */}
              {showValidatorCard && (
                <ApprovalActionsBar
                  variant="approver"
                  layout="card"
                  showBack={false}
                  eyebrow="Your validation"
                  title="Report awaiting validation"
                  subtitle="Review the event report, then validate it or send it back."
                  approveLabel="Validate report"
                  clarifyLabel="Send report for clarification"
                  canApprove
                  canClarify
                  approveRequiresReason={false}
                  approveDisabled={!canValidatorValidate}
                  minReasonLength={5}
                  reasonPlaceholder="Required to send the report for clarification"
                  onApprove={() => eventReport.onValidateReport?.()}
                  onClarify={async (reason) => {
                    await handleClarifyReport(reason);
                    await handleRefresh();
                  }}
                  loading={
                    actionsBusy ||
                    Boolean(eventReport.isValidating) ||
                    Boolean(isClarifyingReport)
                  }
                />
              )}

              {/* Proposer: Close EPC / Submit changes (no reason box). */}
              {showProposerActions && (
                <section
                  className="approval-decision-card"
                  aria-label="Your actions"
                >
                  <div className="approval-decision-card-head">
                    <span className="approval-decision-card-eyebrow">
                      Your actions
                    </span>
                  </div>

                  <ApprovalActionsBar
                    variant="proposer"
                    showBack={false}
                    canSubmit={Boolean(resubmit)}
                    onSubmit={resubmit?.onSubmit}
                    submitLabel={
                      resubmit?.isSubmitting
                        ? "Submitting..."
                        : (resubmit?.label ?? "Final Submit")
                    }
                    canAcceptAndClose={canCloseEpc}
                    onAcceptAndClose={handleCloseEPC}
                    acceptAndCloseLabel={
                      isClosingEPC ? "Closing..." : "Close EPC"
                    }
                    loading={actionsBusy}
                  />
                </section>
              )}
            </DetailPageLayout.Side>
          )}
        </DetailPageLayout.Body>
      </DetailPageLayout>

      <ReasonActionModal
        open={Boolean(reasonModal.mode)}
        mode={reasonModal.mode}
        loading={reasonModal.loading}
        onClose={closeReasonModal}
        onConfirm={handleReasonConfirm}
      />
    </>
  );
};

export default ActivityFormView;
