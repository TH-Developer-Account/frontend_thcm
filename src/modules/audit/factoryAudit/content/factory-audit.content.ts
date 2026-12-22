// modules/audit/factoryAudit/content/factory-audit.content.ts
//
// Static UI copy, kept out of components — mirrors
// dealerAudit/content/dealer-audit.content.ts's shape.

export const factoryAuditContent = {
  common: {
    loadError: "Something went wrong",
    retry: "Try again",
    noAccess: "Access restricted",
    noAccessHelp:
      "You don't have access to this screen. Contact your admin if you believe this is a mistake.",
  },
  ui: {
    guard: {
      loading: "Checking your access…",
      deniedTitle: "Access restricted",
      deniedDescription:
        "You don't have access to Factory Audit administration. Contact your admin if you believe this is a mistake.",
    },
    myAssignments: {
      title: "My Audits",
      subtitle: "Factory audits assigned to you.",
      emptyTitle: "No audits assigned yet",
      emptyDescription: "Audits assigned to you will show up here.",
      statusAssigned: "In progress",
      statusSubmitted: "Submitted",
      statusReassigned: "Reassigned",
      scoredOf: "{scored} of {total} scored",
      continueAction: "Continue",
    },
    checklist: {
      submitAction: "Submit",
      submitIncompleteHint: "Score every checkpoint before submitting.",
      submittedBanner: "This audit has been submitted.",
    },
    itemPage: {
      saveAndNext: "Save & next",
      save: "Save",
      backToChecklist: "Back to checklist",
    },
    dashboard: {
      title: "Dashboard",
      scheduleAuditAction: "Schedule audit",
      totalMetricLabel: "Total scheduled",
      totalMetricDescription: "All factory audits scheduled",
      tableTitle: "Scheduled audits",
      seeAllAuditsAction: "See all audits",
      tableEmptyTitle: "No audits scheduled yet",
      tableEmptyDescription: "Schedule a factory audit to see it listed here.",
    },
    auditsListing: {
      title: "Scheduled audits",
      subtitle: "Every factory audit instance scheduled so far.",
      scheduleAuditAction: "Schedule audit",
      searchPlaceholder: "Search vendor, code or process category",
      emptyTitle: "No audits scheduled yet",
      emptyTitleFiltered: "No audits match your search",
      emptyDescription: "Schedule a factory audit to see it listed here.",
      emptyDescriptionFiltered: "Try a different vendor, code or category.",
    },
    templatesListing: {
      eyebrow: "Factory Audit",
      title: "Checklist library",
      subtitle:
        "Build, review and reuse inspection standards across process categories.",
      createTemplateAction: "Create checklist",
      searchPlaceholder: "Search by template name or process category",
      emptyTitle: "No checklist templates yet",
      emptyTitleFiltered: "No templates match your filters",
      emptyDescription:
        "Create your first checklist template to start auditing.",
      emptyDescriptionFiltered: "Try another search or status.",
    },
    instanceDetail: {
      progressTitle: "Scoring progress",
      comparisonTitle: "Score comparison",
      approvalTitle: "Approval",
      finalizeAction: "Finalize scoring",
      finalizeIncompleteHint:
        "Every assigned auditor must submit before scoring can be finalized.",
      submitForApprovalAction: "Submit for approval",
      finalizedBanner: "Scoring has been finalized for this audit.",
      submittedBanner: "This audit has been submitted for approval.",
      noCheckpointsEmptyTitle: "Nothing to compare yet",
    },
  },
} as const;

export {
  formatAuditMessage as formatFactoryMessage,
  formatCount as formatFactoryCount,
} from "../../shared/execution/audit-execution.content.ts";
