// modules/audit/factoryAudit/pages/FactoryAuditDashboardPage.tsx
//
// Admin landing page for Factory Audit. Everything here is computed in
// the browser from the one GET /factory-audit/instances call — mirrors
// Dealer Audit's dashboard principle (see DealerAuditDashboardPage.tsx's
// header comment: "Everything is computed in the browser from the audit
// list the server already scoped to this user").
//
// No Open/Closed status card: FactoryAuditInstance has no stored status
// field at all (confirmed directly in schema.prisma — its own comment
// reads "No stored status field — lifecycle is read off the linked
// WorkflowInstance(s)"), and the confirmed list endpoint's Prisma
// `include` only brings in vendor + template, no rounds, no workflow.
// Revisit once that endpoint is extended to expose round/workflow status,
// or a per-instance detail page exists to justify fetching it per row.
//
// No per-row "View" action: there's no instance-detail page yet.
//
// "Manage templates" moved off this page into the Templates section of
// the sidebar/listing (FactoryTemplateListPage) — only "Schedule audit"
// stays here as a quick action. The table is topped with a "See all
// audits" link to the full FactoryAuditListPage, same shape as Dealer
// Audit's dashboard "Upcoming audits" panel.

import { useMemo } from "react";
import { CalendarPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";

import Button from "../../../../components/common/Button";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import SimpleViewTable from "../../../../components/ui/tables/SimpleViewTable";
import { factoryAuditContent as content } from "../content/factory-audit.content.ts";
import { FACTORY_AUDIT_ROUTES } from "../factory-audit.routes.ts";
import { useFactoryAuditInstances } from "../hooks/useFactoryAuditDashboard.ts";
import { FACTORY_INSTANCE_COLUMNS } from "../utils/factory-instance-table.columns.tsx";
import type { FactoryAuditInstanceListItem } from "../types/factory-instance.types.ts";

const text = content.ui.dashboard;

interface ProcessCategoryCount {
  processCategory: string;
  count: number;
}

/** One count per process category actually present in the data — the set
 * of process categories isn't a fixed enum, so this can't be a static list
 * of cards the way the dealer dashboard's deadline shortcuts are. */
function useProcessCategoryCounts(
  instances: readonly FactoryAuditInstanceListItem[],
): ProcessCategoryCount[] {
  return useMemo(() => {
    const counts = new Map<string, number>();
    for (const instance of instances) {
      const category = instance.vendor.processCategory;
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    return Array.from(counts, ([processCategory, count]) => ({
      processCategory,
      count,
    })).sort((a, b) => a.processCategory.localeCompare(b.processCategory));
  }, [instances]);
}

export default function FactoryAuditDashboardPage() {
  const navigate = useNavigate();
  const instancesQuery = useFactoryAuditInstances();
  const instances = instancesQuery.data ?? [];
  const processCategoryCounts = useProcessCategoryCounts(instances);
  const isLoading = instancesQuery.isLoading;
  const metricState = isLoading ? "loading" : undefined;

  return (
    <PageSectionLayout className="factory-audit-page">
      <PageHeader
        headerText={text.title}
        navigation={{
          variant: "breadcrumbs",
          ariaLabel: `${text.title} page location`,
          separator: "›",
          breadcrumbs: [
            { label: "Home Screen", href: "/" },
            { label: text.title },
          ],
        }}
      >
        <Button
          text={text.scheduleAuditAction}
          variant="brand"
          Icon={CalendarPlus}
          onClick={() => navigate(FACTORY_AUDIT_ROUTES.instances.schedule)}
        />
      </PageHeader>

      <div className="flex flex-col gap-5">
        <MetricGrid aria-label="Summary">
          <MetricCard
            label={text.totalMetricLabel}
            value={isLoading ? undefined : instances.length}
            state={metricState}
            tone="brand"
            description={text.totalMetricDescription}
          />
          {processCategoryCounts.map(({ processCategory, count }) => (
            <MetricCard
              key={processCategory}
              label={processCategory}
              value={isLoading ? undefined : count}
              state={metricState}
            />
          ))}
        </MetricGrid>

        <SimpleViewTable
          title={text.tableTitle}
          headerActions={
            <Button
              text={text.seeAllAuditsAction}
              appearance="ghost"
              variant="secondary"
              size="sm"
              onClick={() => navigate(FACTORY_AUDIT_ROUTES.instances.list)}
            />
          }
          data={instances.slice(0, 5)}
          columns={FACTORY_INSTANCE_COLUMNS}
          getRowId={(instance) => instance.id}
          loading={isLoading}
          emptyTitle={text.tableEmptyTitle}
          emptyDescription={text.tableEmptyDescription}
        />
      </div>
    </PageSectionLayout>
  );
}
