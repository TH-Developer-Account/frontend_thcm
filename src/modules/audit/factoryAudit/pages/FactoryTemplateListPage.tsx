// modules/audit/factoryAudit/pages/FactoryTemplateListPage.tsx
//
// Checklist template library — the "Listing" child under the sidebar's
// Templates section, matching Dealer Audit's own "Checklist library" page
// both in layout (eyebrow + title + subtitle + "Create checklist", no
// breadcrumb — ChecklistLibrary.tsx's own markup skips PageHeader's
// navigation prop entirely) and in structure (status tabs + search +
// table), reusing the shared status-tab constants/label/badge helpers
// from audit/shared/templates/audit-template.constants.ts.
//
// NOT built on the shared ChecklistLibrary/TableListing component Dealer
// uses: that component's row type (AuditTemplateListRow) carries
// sectionCount/parameterCount/totalPoints/description/updatedByName and
// expects server-side pagination/sorting. Factory's confirmed list
// endpoint (factoryTemplateApi.listTemplates) is a plain, unpaginated
// findMany with none of those aggregates — building rows that fake them,
// or fetching every template's full tree just to compute them, would be
// guessing data or reintroducing the N+1 this module has deliberately
// avoided elsewhere. So this page is a lighter SimpleViewTable listing
// over the fields the endpoint actually returns; everything else
// (status tabs, search, badges) still reuses the shared helpers so it
// doesn't reinvent them.

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Badge } from "../../../../components/common/Badge";
import Button from "../../../../components/common/Button";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { SearchInput } from "../../../../components/forms/SearchInput";
import SimpleViewTable, {
  type SimpleTableColumn,
} from "../../../../components/ui/tables/SimpleViewTable";
import { formatDate } from "../../../../utils/format";
import {
  getTemplateStatusBadgeVariant,
  getTemplateStatusLabel,
  TEMPLATE_STATUS_FILTER_TABS,
} from "../../shared/templates/audit-template.constants.ts";
import type { TemplateStatusTab } from "../../shared/checklist/ChecklistLibrary";
import { factoryAuditContent as content } from "../content/factory-audit.content.ts";
import { FACTORY_AUDIT_ROUTES } from "../factory-audit.routes.ts";
import { useFactoryAuditTemplates } from "../hooks/useFactoryTemplateListing.ts";
import type { FactoryTemplateListItem } from "../types/factory-template.types.ts";

const text = content.ui.templatesListing;

const COLUMNS: SimpleTableColumn<FactoryTemplateListItem>[] = [
  {
    key: "name",
    header: "Template",
    render: (template) => template.name,
  },
  {
    key: "processCategory",
    header: "Process category",
    render: (template) => template.processCategory,
  },
  {
    key: "status",
    header: "Status",
    render: (template) => (
      <Badge variant={getTemplateStatusBadgeVariant(template.status)}>
        {getTemplateStatusLabel(template.status)}
      </Badge>
    ),
  },
  {
    key: "version",
    header: "Version",
    align: "right",
    render: (template) => `v${template.version}`,
  },
  {
    key: "updatedAt",
    header: "Last updated",
    align: "right",
    render: (template) => formatDate(template.updatedAt),
  },
];

const matchesSearch = (
  template: FactoryTemplateListItem,
  query: string,
): boolean =>
  `${template.name} ${template.processCategory}`.toLowerCase().includes(query);

export default function FactoryTemplateListPage() {
  const navigate = useNavigate();
  const templatesQuery = useFactoryAuditTemplates();
  const templates = templatesQuery.data ?? [];
  const isLoading = templatesQuery.isLoading;

  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState<TemplateStatusTab>("ALL");

  const query = search.trim().toLowerCase();
  const hasActiveQuery = query.length > 0 || statusTab !== "ALL";

  const visibleTemplates = useMemo(() => {
    return templates.filter((template) => {
      if (statusTab !== "ALL" && template.status !== statusTab) return false;
      if (query && !matchesSearch(template, query)) return false;
      return true;
    });
  }, [templates, query, statusTab]);

  return (
    <PageSectionLayout className="factory-audit-page">
      <PageHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-eyebrow text-(--color-brand)">
              {text.eyebrow}
            </span>
            <h1 className="text-page-title text-(--color-text-primary)">
              {text.title}
            </h1>
            <p className="text-body-sm text-(--color-text-secondary)">
              {text.subtitle}
            </p>
          </div>
          <Button
            text={text.createTemplateAction}
            variant="brand"
            Icon={Plus}
            onClick={() => navigate(FACTORY_AUDIT_ROUTES.template.create)}
          />
        </div>
      </PageHeader>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <FilterTabs<TemplateStatusTab>
            items={TEMPLATE_STATUS_FILTER_TABS}
            value={statusTab}
            onChange={setStatusTab}
            ariaLabel="Filter templates by status"
            variant="underline"
          />
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={text.searchPlaceholder}
          />
        </div>

        <SimpleViewTable
          data={visibleTemplates}
          columns={COLUMNS}
          getRowId={(template) => template.id}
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
