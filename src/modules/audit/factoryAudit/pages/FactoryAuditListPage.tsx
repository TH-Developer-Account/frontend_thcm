// modules/audit/factoryAudit/pages/FactoryAuditListPage.tsx
//
// Full listing of scheduled Factory Audit instances — the "Listing" child
// under the sidebar's Audits section, mirroring Dealer Audit's own Audits
// Listing page both in layout (title + subtitle + action button, no
// breadcrumb — confirmed against Dealer's actual rendered page, which
// skips PageHeader's navigation prop entirely for a listing page, unlike
// its Dashboard) and in structure (search + table), but built on Factory's
// simpler SimpleViewTable rather than Dealer's TanStack-table-based
// TableListing/AuditList: Factory's list endpoint returns a flat,
// unpaginated array (see useFactoryAuditDashboard.ts) and has no
// status/dueAt fields for AuditList's dealer-specific sorting to key off,
// so a client-side search over SimpleViewTable is the simplest fit for
// what the data actually supports.

import { useMemo, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";

import Button from "../../../../components/common/Button";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { SearchInput } from "../../../../components/forms/SearchInput";
import SimpleViewTable from "../../../../components/ui/tables/SimpleViewTable";
import { factoryAuditContent as content } from "../content/factory-audit.content.ts";
import { FACTORY_AUDIT_ROUTES } from "../factory-audit.routes.ts";
import { useFactoryAuditInstances } from "../hooks/useFactoryAuditDashboard.ts";
import {
  FACTORY_INSTANCE_COLUMNS,
  matchesFactoryInstanceSearch,
} from "../utils/factory-instance-table.columns.tsx";

const text = content.ui.auditsListing;

export default function FactoryAuditListPage() {
  const navigate = useNavigate();
  const instancesQuery = useFactoryAuditInstances();
  const instances = instancesQuery.data ?? [];
  const isLoading = instancesQuery.isLoading;

  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const hasActiveQuery = query.length > 0;

  const visibleInstances = useMemo(() => {
    if (!query) return instances;
    return instances.filter((instance) =>
      matchesFactoryInstanceSearch(instance, query),
    );
  }, [instances, query]);

  return (
    <PageSectionLayout className="factory-audit-page">
      <PageHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-page-title text-(--color-text-primary)">
              {text.title}
            </h1>
            <p className="text-body-sm text-(--color-text-secondary)">
              {text.subtitle}
            </p>
          </div>
          <Button
            text={text.scheduleAuditAction}
            variant="brand"
            Icon={CalendarPlus}
            onClick={() => navigate(FACTORY_AUDIT_ROUTES.instances.schedule)}
          />
        </div>
      </PageHeader>

      <div className="flex flex-col gap-4">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder={text.searchPlaceholder}
        />

        <SimpleViewTable
          data={visibleInstances}
          columns={FACTORY_INSTANCE_COLUMNS}
          getRowId={(instance) => instance.id}
          onRowClick={(instance) =>
            navigate(FACTORY_AUDIT_ROUTES.instances.detail(instance.id))
          }
          loading={isLoading}
          emptyTitle={
            hasActiveQuery ? text.emptyTitleFiltered : text.emptyTitle
          }
          emptyDescription={
            hasActiveQuery
              ? text.emptyDescriptionFiltered
              : text.emptyDescription
          }
        />
      </div>
    </PageSectionLayout>
  );
}
