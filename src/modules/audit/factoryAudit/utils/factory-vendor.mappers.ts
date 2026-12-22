// modules/audit/factoryAudit/utils/factory-vendor.mappers.ts
//
// Business Partner -> Factory vendor option shape conversion. The ONLY
// place that knows both shapes, so factory-instance.api.ts stays a thin
// HTTP layer and this stays unit-testable on its own (SRP).
//
// Factory Audit has no vendor/supplier listing endpoint of its own — the
// Schedule Audit screen's vendor dropdown is sourced from the Business
// Partner list, filtered to isFactoryVendor (GET
// /business-partner?isFactoryVendor=true) instead. See FactoryVendorOption's
// doc comment in ../types/factory-instance.types.ts: id here is the linked
// Supplier's id, not the Business Partner's — that's the id
// FactoryAuditInstance.vendorId actually resolves against.

import type { BusinessPartner } from "../../../admin/business-partners/utils/bp.types.ts";
import type { FactoryVendorOption } from "../types/factory-instance.types.ts";

export const mapBusinessPartnerToVendorOption = (
  partner: BusinessPartner,
): FactoryVendorOption | null => {
  // No linked Supplier (shouldn't happen for a partner the list query
  // already filtered to isFactoryVendor — provisionSupplierForVendor
  // creates the link in the same transaction the tag is set in — but a
  // vendor with no resolvable id can't be scheduled against, so it's
  // dropped here rather than submitted and failing server-side with
  // "Vendor not found").
  if (!partner.supplierId) return null;

  return {
    id: partner.supplierId,
    name: partner.organizationName,
    // internalId, not vendorCode: vendorCode only exists on BusinessPartnerDetail
    // (the single-record view), not on the BusinessPartner list row this
    // mapper receives. internalId is also the field the schema already uses
    // elsewhere to key a BusinessPartner from an external record (see
    // User.businessPartnerId's own schema comment), making it the closest
    // thing to a stable display code this list row has.
    code: partner.internalId,
    isActive: partner.status === "Active",
  };
};
