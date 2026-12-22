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
  /** FACTORY_AUDIT_AUDITOR (or admin): see and score "My Audits". */
  canTakeAssignments: boolean;
  /**
   * FACTORY_AUDIT_REVIEW (or admin): finalize scoring, flag/unflag
   * checkpoints, submit for approval — the reviewer surface on an audit
   * instance's detail page. The instance's progress/comparison GET
   * routes (factoryAudit.routes.ts) accept either the Admin or the
   * Review module grant via a scoped authorizeAdminOrReview() gate, so a
   * Reviewer-only user (Review grant, no Admin grant) can read the data
   * these action buttons need, not just see the buttons themselves.
   */
  canReview: boolean;
}

export const NO_FACTORY_PERMISSIONS: FactoryAuditPermissions = {
  canManageTemplates: false,
  canScheduleAudits: false,
  canTakeAssignments: false,
  canReview: false,
};

/** Admin, Auditor and Reviewer grants are independent on the backend (each
 * route authorizes against its own module — see factoryAudit.routes.ts),
 * but canTakeAssignments/canReview are kept true for either here, same as
 * isAdmin itself already being "canManageApp OR the admin module grant" in
 * useFactoryAuditAccess.ts — an org that only ever grants its admins every
 * module shouldn't need a second grant just to see "My Audits" or the
 * reviewer actions in the UI. The backend's own authorize() call on those
 * routes is the real gate. */
export function getFactoryAuditPermissions(
  isAdmin: boolean,
  isAuditor: boolean,
  isReviewer: boolean,
): FactoryAuditPermissions {
  return {
    canManageTemplates: isAdmin,
    canScheduleAudits: isAdmin,
    canTakeAssignments: isAdmin || isAuditor,
    canReview: isAdmin || isReviewer,
  };
}
