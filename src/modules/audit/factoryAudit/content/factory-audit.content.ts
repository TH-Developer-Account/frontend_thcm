// modules/audit/factoryAudit/content/factory-audit.content.ts
//
// Static UI copy, kept out of components — mirrors
// dealerAudit/content/dealer-audit.content.ts's shape.

export const factoryAuditContent = {
  ui: {
    guard: {
      loading: "Checking your access…",
      deniedTitle: "Access restricted",
      deniedDescription:
        "You don't have access to Factory Audit administration. Contact your admin if you believe this is a mistake.",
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
  },
} as const;
