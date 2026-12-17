// modules/audit/factoryAudit/config/factory-template.config.ts
//
// Factory Audit's field configuration for the shared template builder.
//
// processCategory is a plain string column on the server (see
// FactoryAuditTemplate.processCategory in schema.prisma — "e.g. 'Forging',
// 'Machining'"), not a Prisma enum, and it is also the exact-match key
// `resolvePublishedTemplateForVendor` uses to pair a vendor with its
// template. A typo would silently orphan a template (no vendor can ever
// match it) rather than fail loudly — confirmed against the project's 10
// real checksheets (one per process), this is now a select of exactly
// those 10 labels rather than free text, so a template can no longer be
// created under a category no vendor will ever have.

import type {
  AuditTemplateFieldConfig,
  AuditTemplateSelectFieldConfig,
} from "../../shared/templates/audit.template.types.ts";

/**
 * The 10 process categories confirmed against the real checksheet
 * workbooks (Sheetmetal, Fabrication, Casting, Forging, Heat Treatment,
 * Machining, Proprietary, Electrical wire harness, Polymer/Rubber,
 * Painting) — each file's own title/tab name gave the label; the value
 * IS what's stored on FactoryAuditTemplate.processCategory and matched
 * against Supplier.processCategory, same convention as Dealer's
 * DEALER_FACILITY_TYPE_OPTIONS (dealer-template.config.ts): keep these
 * human-readable and stable, since renaming one does not rename rows
 * already saved under the old value.
 */
export const FACTORY_PROCESS_CATEGORIES: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: "Sheet metal", label: "Sheet metal" },
  { value: "Fabrication", label: "Fabrication" },
  { value: "Casting", label: "Casting" },
  { value: "Forging", label: "Forging" },
  { value: "Heat Treatment", label: "Heat Treatment" },
  { value: "Machining", label: "Machining" },
  { value: "Proprietary", label: "Proprietary" },
  { value: "Electrical", label: "Electrical" },
  { value: "Polymer & Rubber", label: "Polymer & Rubber" },
  { value: "Painting", label: "Painting" },
];

export const FACTORY_DETAIL_FIELD_KEYS = {
  processCategory: "processCategory",
} as const;

export const FACTORY_TEMPLATE_DETAIL_FIELDS: readonly AuditTemplateSelectFieldConfig[] =
  [
    {
      type: "select",
      key: FACTORY_DETAIL_FIELD_KEYS.processCategory,
      label: "Process category",
      required: true,
      options: FACTORY_PROCESS_CATEGORIES,
      helperText:
        "Must exactly match the vendor's process category — this is how a vendor is matched to its template.",
    },
  ];

/**
 * Factory's checkpoints carry no extra dropdown fields of their own (no
 * Function/Category equivalent confirmed) — an empty config, not an
 * omitted one, so the builder renders no configuredFields block for them.
 * Typed as the general union (not AuditTemplateSelectFieldConfig) since
 * an empty array carries no type commitment either way, and the union is
 * what a future parameter field would actually be declared as.
 */
export const FACTORY_TEMPLATE_PARAMETER_FIELDS: readonly AuditTemplateFieldConfig[] =
  [];
