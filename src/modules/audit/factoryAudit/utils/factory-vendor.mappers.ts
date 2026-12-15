// modules/audit/factoryAudit/utils/factory-vendor.mappers.ts
//
// Business Partner -> Factory vendor option shape conversion. The ONLY
// place that knows both shapes, so factory-instance.api.ts stays a thin
// HTTP layer and this stays unit-testable on its own (SRP).
//
// Factory Audit has no vendor/supplier listing endpoint of its own — the
// Schedule Audit screen's vendor dropdown is sourced from the existing,
// confirmed Business Partner list (GET /business-partner) instead. See
// FactoryVendorOption's doc comment in ../types/factory-instance.types.ts
// for the open question this leaves (Business Partner vs. the Supplier
// model FactoryAuditInstance.vendorId actually references).

import type { BusinessPartner } from "../../../admin/business-partners/utils/bp.types.ts";
import type { FactoryVendorOption } from "../types/factory-instance.types.ts";

export const mapBusinessPartnerToVendorOption = (
  partner: BusinessPartner,
): FactoryVendorOption => ({
  id: partner.id,
  name: partner.organizationName,
  // internalId, not vendorCode: vendorCode only exists on BusinessPartnerDetail
  // (the single-record view), not on the BusinessPartner list row this
  // mapper receives. internalId is also the field the schema already uses
  // elsewhere to key a BusinessPartner from an external record (see
  // User.businessPartnerId's own schema comment), making it the closest
  // thing to a stable display code this list row has.
  code: partner.internalId,
  isActive: partner.status === "Active",
});
