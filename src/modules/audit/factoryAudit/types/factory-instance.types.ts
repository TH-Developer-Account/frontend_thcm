// modules/audit/factoryAudit/types/factory-instance.types.ts
//
// "Schedule a factory audit" contracts — confirmed against
// modules/factory-audit/factoryAudit.services.ts (scheduleFactoryAuditInstance)
// and schema.prisma's AuditorRole / PartCategory enums. This screen is
// scoped to creating the root INITIAL instance only; round history,
// scoring and classification types belong to later screens, not here.

/** Confirmed Prisma enum — not a guess. */
export type FactoryAuditorRole = "QUALITY" | "SCM" | "PE";

/** Confirmed Prisma enum — not a guess. */
export type FactoryPartCategory = "S" | "C" | "A" | "GENERAL";

/** Confirmed Prisma enum — not a guess. */
export type FactoryEvaluationState = "NEW" | "REAUDIT";

export interface FactoryAuditAssignmentInput {
  auditorId: string;
  role: FactoryAuditorRole;
}

/** POST /factory-audit/instances body. */
export interface ScheduleFactoryAuditPayload {
  vendorId: string;
  workspaceId: string;
  targetPartCategories: FactoryPartCategory[];
  assignments: FactoryAuditAssignmentInput[];
}

export interface FactoryAuditInstance {
  id: string;
  vendorId: string;
  workspaceId: string;
  templateId: string;
  targetPartCategories: FactoryPartCategory[];
  createdAt: string;
}

/**
 * One row of GET /factory-audit/instances — confirmed directly against
 * schema.prisma's FactoryAuditInstance model (read in full, not a search
 * snippet) and modules/factory-audit/factoryAudit.services.ts's
 * listFactoryAuditInstances.
 *
 * Deliberately narrower than FactoryAuditInstance above: the list
 * endpoint's Prisma `include` only brings in vendor{name,code,
 * processCategory} and template{name,processCategory,version} — no
 * rounds, no linked WorkflowInstance. There is no stored status field on
 * FactoryAuditInstance at all (the schema's own comment says so — status
 * is read off the linked WorkflowInstance(s)), so this type carries no
 * open/closed flag. Showing one honestly would need the list endpoint to
 * start including round/workflow data, which it does not today.
 */
export interface FactoryAuditInstanceListItem {
  id: string;
  vendorId: string;
  templateId: string;
  evaluationState: FactoryEvaluationState;
  targetPartCategories: FactoryPartCategory[];
  createdAt: string;
  vendor: {
    name: string;
    code: string;
    processCategory: string;
  };
  template: {
    name: string;
    processCategory: string;
    version: number;
  };
}

/**
 * Minimal vendor option for the Schedule Audit screen's selector.
 *
 * Sourced from Business Partner records tagged isFactoryVendor (GET
 * /business-partner?isFactoryVendor=true — see businessPartnerApi.list in
 * admin/business-partners), not a dedicated "vendor" or Supplier-listing
 * endpoint — none exists. See mapBusinessPartnerToVendorOption in
 * factory-vendor.mappers.ts for the conversion.
 *
 * Deliberately carries no processCategory: template resolution for a
 * scheduled audit happens entirely server-side
 * (resolvePublishedTemplateForVendor reads processCategory off the
 * Supplier row keyed by vendorId), and this screen never reads or submits
 * that field today, so there is nothing here for this type to carry.
 *
 * Resolved: Business Partner and Supplier are now linked —
 * BusinessPartner.isFactoryVendor tagging provisions exactly one linked
 * Supplier row (businessPartner.services.ts's provisionSupplierForVendor),
 * and `id` here is that Supplier's id (not the BusinessPartner's), so it
 * always resolves against FactoryAuditInstance.vendorId server-side. See
 * mapBusinessPartnerToVendorOption, which reads partner.supplierId.
 */
export interface FactoryVendorOption {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

/**
 * Minimal auditor option for the assignment picker.
 *
 * Confirmed: sourced from the generic GET /users endpoint (admin/users'
 * userApi.getUsers, via useUserSearch), not a Factory-specific endpoint —
 * see useFactoryAuditorOptions in useScheduleFactoryAudit.ts for the
 * adapter that maps a searched User down to this shape.
 */
export interface FactoryAuditorOption {
  id: string;
  name: string;
}
