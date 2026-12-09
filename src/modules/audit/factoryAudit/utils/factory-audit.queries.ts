// modules/audit/factoryAudit/utils/factory-audit.queries.ts
//
// Centralized query-key factory for Factory Audit — nothing in this
// module builds a query key inline. Mirrors dealerAuditKeys's shape.

export const factoryAuditKeys = {
  all: ["factory-audit"] as const,

  // ── Checklist templates ──
  templates: () => [...factoryAuditKeys.all, "templates"] as const,
  templateList: () => [...factoryAuditKeys.templates(), "list"] as const,
  templateDetails: () => [...factoryAuditKeys.templates(), "detail"] as const,
  templateDetail: (templateId: string) =>
    [...factoryAuditKeys.templateDetails(), templateId] as const,

  // ── Audit instances ──
  instances: () => [...factoryAuditKeys.all, "instances"] as const,

  // ── Master data for the Schedule Audit screen's vendor selector ──
  // (see factory-instance.api.ts — not yet backed by a confirmed
  // endpoint). The auditor selector has no key here: it runs through
  // admin/users' useUserSearch, under userKeys.search(...) instead —
  // Factory Audit doesn't own that cache entry.
  masters: () => [...factoryAuditKeys.all, "masters"] as const,
  vendorOptions: () => [...factoryAuditKeys.masters(), "vendors"] as const,
} as const;
