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
// Built on ManagementTable rather than Dealer's shared ChecklistLibrary/
// DataTable: that pairing expects server-side pagination/sorting and a
// richer row (AuditTemplateListRow — sectionCount/parameterCount/
// totalPoints/description/updatedByName). Factory's confirmed list
// endpoint (factoryTemplateApi.listTemplates) is a plain, unpaginated
// findMany with none of those aggregates — building rows that fake them,
// or fetching every template's full tree just to compute them, would be
// guessing data or reintroducing the N+1 this module has deliberately
// avoided elsewhere. ManagementTable still gives a real pager, though:
// with no totalRowCount/pageCount passed, it paginates the already-
// fetched array client-side (the same "client pagination slices the
// complete rows collection" mode admin/users' UserTable.tsx uses), which
// is an honest page-through of real data rather than a decorative one.
//
// The name cell and row actions now mirror Dealer's own checklist
// library exactly (checklistTemplate.columns.tsx's name-button /
// buildMenuItems pattern, same as admin/users' UserTable.tsx also does
// for its own ManagementTable actions column): the template name IS the
// "View" affordance — clicking it opens the read-only
// FactoryChecklistTemplateViewPage, never the editor directly — and a
// per-row ActionMenu carries View / Edit / New version, gated on that
// row's own lifecycle status. There is no row-level onRowClick any more
// (Dealer's table isn't clickable as a whole either — only the name and
// the action menu are), and no Archive or Delete item: Factory's backend
// has no archive lifecycle and no delete endpoint (see
// useFactoryChecklistTemplateEditor.ts's header comment), so Edit
// (DRAFT only) and New version (non-DRAFT only) are the only real
// actions here.

import { useMemo, useState } from "react";
import { Eye, FilePlus2, Pencil, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";

import ActionMenu, {
  type ActionMenuItem,
} from "../../../../components/common/ActionMenu";
import { Badge } from "../../../../components/common/Badge";
import Button from "../../../../components/common/Button";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { SearchInput } from "../../../../components/forms/SearchInput";
import ManagementTable from "../../../../components/ui/tables/ManagementTable/ManagementTable";
import type { ManagementTableColumn } from "../../../../components/ui/tables/ManagementTable/ManagementTable.types";
import { formatDate } from "../../../../utils/format";
import {
  getTemplateStatusBadgeVariant,
  getTemplateStatusLabel,
  TEMPLATE_STATUS_FILTER_TABS,
} from "../../shared/templates/audit-template.constants.ts";
import type { TemplateStatusTab } from "../../shared/checklist/ChecklistLibrary";
import { factoryAuditContent as content } from "../content/factory-audit.content.ts";
import { FACTORY_AUDIT_ROUTES } from "../factory-audit.routes.ts";
import { useFactoryAuditAccess } from "../hooks/useFactoryAuditAccess.ts";
import { useFactoryAuditTemplates } from "../hooks/useFactoryTemplateListing.ts";
import { useCreateFactoryChecklistTemplateVersion } from "../hooks/useFactoryChecklistTemplates.ts";
import type { FactoryTemplateListItem } from "../types/factory-template.types.ts";

const text = content.ui.templatesListing;

// Matches Dealer's own default page size (DEFAULT_DEALER_TEMPLATE_LIST_PARAMS).
const TEMPLATES_PAGE_SIZE = 10;

const matchesSearch = (
  template: FactoryTemplateListItem,
  query: string,
): boolean =>
  `${template.name} ${template.processCategory}`.toLowerCase().includes(query);

function getColumns({
  canManage,
  onView,
  onEdit,
  onNewVersion,
}: {
  canManage: boolean;
  onView: (template: FactoryTemplateListItem) => void;
  onEdit: (template: FactoryTemplateListItem) => void;
  onNewVersion: (template: FactoryTemplateListItem) => void;
}): ManagementTableColumn<FactoryTemplateListItem>[] {
  const buildMenuItems = (
    template: FactoryTemplateListItem,
  ): ActionMenuItem<FactoryTemplateListItem>[] => {
    const isDraft = template.status === "DRAFT";

    return [
      { id: "view", label: "View", Icon: Eye, onClick: onView },
      {
        id: "edit",
        label: "Edit",
        Icon: Pencil,
        hidden: !canManage || !isDraft,
        onClick: onEdit,
      },
      {
        id: "new-version",
        label: "New version",
        Icon: FilePlus2,
        hidden: !canManage || isDraft,
        onClick: onNewVersion,
      },
    ];
  };

  return [
    {
      key: "name",
      header: "Template",
      render: (template) => (
        <button
          type="button"
          onClick={() => onView(template)}
          className="block max-w-full cursor-pointer truncate text-left font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-focus"
        >
          {template.name}
        </button>
      ),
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
      key: "isActive",
      header: "Active",
      render: (template) => (
        <Badge variant={template.isActive ? "ACTIVE" : "INACTIVE"}>
          {template.isActive ? "Active" : "Inactive"}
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
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      render: (template) => (
        <ActionMenu
          row={template}
          actions={buildMenuItems(template)}
          size="sm"
          ariaLabel={`Actions for ${template.name}`}
        />
      ),
    },
  ];
}

export default function FactoryTemplateListPage() {
  const navigate = useNavigate();
  const permissions = useFactoryAuditAccess();
  const templatesQuery = useFactoryAuditTemplates();
  const templates = templatesQuery.data ?? [];
  const isLoading = templatesQuery.isLoading;
  const newVersionMutation = useCreateFactoryChecklistTemplateVersion();

  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState<TemplateStatusTab>("ALL");
  // Owned here (rather than left to ManagementTable's own internal
  // state) so changing the search or status resets back to page 1 —
  // otherwise a filtered-down list could land the viewer on a page
  // past the end of what's now visible.
  const [pageIndex, setPageIndex] = useState(0);

  const query = search.trim().toLowerCase();
  const hasActiveQuery = query.length > 0 || statusTab !== "ALL";

  // Counts shown on each status tab — computed from the list already in
  // hand. The endpoint has no server-side pagination to drive these from,
  // so this stays local to Factory's page rather than changing the shared
  // TEMPLATE_STATUS_FILTER_TABS constant Dealer also renders from.
  const statusTabs = useMemo(
    () =>
      TEMPLATE_STATUS_FILTER_TABS.map((tab) => ({
        ...tab,
        count:
          tab.value === "ALL"
            ? templates.length
            : templates.filter((template) => template.status === tab.value)
                .length,
      })),
    [templates],
  );

  const visibleTemplates = useMemo(() => {
    return templates.filter((template) => {
      if (statusTab !== "ALL" && template.status !== statusTab) return false;
      if (query && !matchesSearch(template, query)) return false;
      return true;
    });
  }, [templates, query, statusTab]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPageIndex(0);
  };

  const handleStatusTabChange = (value: TemplateStatusTab) => {
    setStatusTab(value);
    setPageIndex(0);
  };

  const handleNewVersion = (template: FactoryTemplateListItem) => {
    if (newVersionMutation.isPending) return;
    newVersionMutation.mutate(template.id, {
      onSuccess: (draft) =>
        navigate(FACTORY_AUDIT_ROUTES.template.edit(draft.id)),
    });
  };

  const columns = useMemo(
    () =>
      getColumns({
        canManage: permissions.canManageTemplates,
        onView: (template) =>
          navigate(FACTORY_AUDIT_ROUTES.template.view(template.id)),
        onEdit: (template) =>
          navigate(FACTORY_AUDIT_ROUTES.template.edit(template.id)),
        onNewVersion: handleNewVersion,
      }),
    // handleNewVersion closes over newVersionMutation, read at click time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [navigate, permissions.canManageTemplates],
  );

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
            items={statusTabs}
            value={statusTab}
            onChange={handleStatusTabChange}
            ariaLabel="Filter templates by status"
            variant="underline"
          />
          <SearchInput
            value={search}
            onChange={handleSearchChange}
            placeholder={text.searchPlaceholder}
            containerClassName="min-w-0 w-full sm:w-80"
          />
        </div>

        <ManagementTable
          rows={visibleTemplates}
          columns={columns}
          getRowId={(template) => template.id}
          loading={isLoading}
          defaultPageSize={TEMPLATES_PAGE_SIZE}
          pageIndex={pageIndex}
          onPageChange={setPageIndex}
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
