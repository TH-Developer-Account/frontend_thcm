// modules/audit/factoryAudit/config/factory-template.config.ts
//
// Factory Audit's field configuration for the shared template builder.
//
// processCategory is a plain string column on the server (see
// FactoryAuditTemplate.processCategory in schema.prisma — "e.g. 'Forging',
// 'Machining'"), not a Prisma enum, and it is also the exact-match key
// `resolvePublishedTemplateForVendor` uses to pair a vendor with its
// template. A typo here silently orphans a template (no vendor can ever
// match it) rather than failing loudly, so this is deliberately a plain
// required text field rather than a guessed closed list of categories —
// inventing an enum of "the" process categories would be worse than
// asking the admin to type it, since a wrong guess looks identical to a
// right one until a vendor fails to resolve a template. Confirm the full
// set of process categories in use (the project's checksheet files name
// at least "Forging" and "Machining") before tightening this to a select.

import type { AuditTemplateTextFieldConfig } from "../../shared/templates/audit.template.types.ts";

export const FACTORY_DETAIL_FIELD_KEYS = {
  processCategory: "processCategory",
} as const;

export const FACTORY_TEMPLATE_DETAIL_FIELDS: readonly AuditTemplateTextFieldConfig[] =
  [
    {
      type: "text",
      key: FACTORY_DETAIL_FIELD_KEYS.processCategory,
      label: "Process category",
      required: true,
      placeholder: "e.g. Forging",
      helperText:
        "Must exactly match the vendor's process category — this is how a vendor is matched to its template.",
      maxLength: 100,
    },
  ];

/**
 * Factory's checkpoints carry no extra dropdown fields of their own (no
 * Function/Category equivalent confirmed) — an empty config, not an
 * omitted one, so the builder renders no configuredFields block for them.
 */
export const FACTORY_TEMPLATE_PARAMETER_FIELDS: readonly AuditTemplateTextFieldConfig[] =
  [];
