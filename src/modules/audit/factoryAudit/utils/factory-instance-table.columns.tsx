// modules/audit/factoryAudit/utils/factory-instance-table.columns.tsx
//
// Shared column defs for the scheduled-audit-instances table, used by both
// FactoryAuditDashboardPage (recent few) and FactoryAuditListPage (the
// full listing) — extracted so the two pages can't drift apart on what a
// row shows. DRY: this was duplicated inline in the dashboard page before
// the listing page existed; pulled out the moment a second consumer
// needed it, rather than pre-extracting speculatively.

import type { SimpleTableColumn } from "../../../../components/ui/tables/SimpleViewTable";
import { formatDate } from "../../../../utils/format";
import type { FactoryAuditInstanceListItem } from "../types/factory-instance.types.ts";

export const FACTORY_INSTANCE_COLUMNS: SimpleTableColumn<FactoryAuditInstanceListItem>[] =
  [
    {
      key: "vendor",
      header: "Vendor",
      render: (instance) => `${instance.vendor.name} (${instance.vendor.code})`,
    },
    {
      key: "processCategory",
      header: "Process category",
      render: (instance) => instance.vendor.processCategory,
    },
    {
      key: "template",
      header: "Template",
      render: (instance) =>
        `${instance.template.name} v${instance.template.version}`,
    },
    {
      key: "targetPartCategories",
      header: "Target part categories",
      render: (instance) => instance.targetPartCategories.join(", "),
    },
    {
      key: "evaluationState",
      header: "Type",
      render: (instance) =>
        instance.evaluationState === "REAUDIT" ? "Re-audit" : "New",
    },
    {
      key: "createdAt",
      header: "Scheduled on",
      align: "right",
      render: (instance) => formatDate(instance.createdAt),
    },
  ];

/** Case-insensitive match across the fields a user would search by. */
export function matchesFactoryInstanceSearch(
  instance: FactoryAuditInstanceListItem,
  query: string,
): boolean {
  const haystack = [
    instance.vendor.name,
    instance.vendor.code,
    instance.vendor.processCategory,
    instance.template.name,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}
