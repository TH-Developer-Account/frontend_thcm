// modules/audit/factoryAudit/utils/factory-audit.permissions.ts
//
// Deliberately scoped to the two screens that exist today (Template
// builder, Schedule audit) — both gate on FACTORY_AUDIT_ADMIN alone, per
// factory-audit-fe-context.md §9 ("Admin: manage templates, schedule
// audits, view/list any instance"). Extend this file alongside whatever
// screen needs a Auditor/Reviewer-level permission next, rather than
// speculatively modeling Dealer Audit's full permission surface now for
// screens Factory doesn't have yet.

export interface FactoryAuditPermissions {
  canManageTemplates: boolean;
  canScheduleAudits: boolean;
}

export const NO_FACTORY_PERMISSIONS: FactoryAuditPermissions = {
  canManageTemplates: false,
  canScheduleAudits: false,
};

const ADMIN_PERMISSIONS: FactoryAuditPermissions = {
  canManageTemplates: true,
  canScheduleAudits: true,
};

/** What an Admin grant on the Factory Audit module may do. */
export function getFactoryAuditPermissions(
  isAdmin: boolean,
): FactoryAuditPermissions {
  return isAdmin ? ADMIN_PERMISSIONS : NO_FACTORY_PERMISSIONS;
}
