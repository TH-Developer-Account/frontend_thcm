// modules/machine-telemetry/components/MachineDirectory.tsx
//
// The paginated, filterable machine listing that replaces
// DataHealthSummary's old separate Stale-machines/Never-reported tables —
// Status is now one filterable/sortable column on this single table
// instead of two disconnected lists covering the same population.
//
// Reuses TableListing (components/ui/tables/DataTable/TableListing.tsx),
// the same table component used elsewhere in the app, rather than a
// bespoke one — it already has server-side pagination built in
// (manualPagination/pageIndex/pageSize/pageCount/onPageChange), so there's
// no pagination code to write here beyond wiring page state to it.
//
// Pagination itself (changing page/page size) is instant — it's always a
// small, indexed LIMIT/OFFSET query, not the unbounded-fetch risk Fleet
// Map's Apply gate exists for. Only the filters (customer/classification/
// status) go through draft-then-Apply, per the explicit decision to match
// Fleet Map/Utilization's pattern for consistency across this module.
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";

import TableListing from "../../../components/ui/tables/DataTable/TableListing";
import { Badge } from "../../../components/common/Badge";
import { useServerPagination } from "../../../hooks/useServerPagination";
import {
  useFleetCustomerOptions,
  useFleetModelOptions,
  useMachineDirectory,
} from "../hooks/useMachineTelemetryQueries";
import {
  MachineDirectoryFilterBar,
  EMPTY_MACHINE_DIRECTORY_FILTER_DRAFT,
  type MachineDirectoryFilterDraft,
} from "./MachineDirectoryFilterBar";
import type {
  FleetClassification,
  MachineDirectoryFilters,
  MachineDirectoryRow,
  MachineStatus,
} from "../types/machineTelemetry.types";
import type { Option } from "../../../components/forms/input.types";

function formatLastReported(lastReportedAt: string | null): string {
  if (!lastReportedAt) return "Never";
  return new Date(lastReportedAt).toLocaleDateString();
}

const COLUMNS: ColumnDef<MachineDirectoryRow>[] = [
  {
    accessorKey: "machineSerialNumber",
    header: "Serial Number",
    meta: { emphasis: true },
  },
  {
    accessorKey: "modelName",
    header: "Model",
    cell: ({ getValue }) => (getValue() as string | null) ?? "—",
  },
  {
    accessorKey: "custCode",
    header: "Customer",
    cell: ({ getValue }) => (getValue() as string | null) ?? "—",
  },
  {
    id: "classification",
    header: "Classification",
    cell: ({ row }) => {
      const isConsiteMachine = row.original.isConsiteMachine;
      if (isConsiteMachine === true) return "ConSite";
      if (isConsiteMachine === false) return "InSite";
      return "Unclassified";
    },
  },
  {
    accessorKey: "plant",
    header: "Plant",
    cell: ({ getValue }) => (getValue() as string | null) ?? "—",
  },
  {
    accessorKey: "lastReportedAt",
    header: "Last Reported",
    cell: ({ getValue }) => formatLastReported(getValue() as string | null),
  },
  {
    accessorKey: "readingGapDays",
    header: "Gap (days)",
    meta: { numeric: true },
    cell: ({ getValue }) => (getValue() as number | null) ?? "—",
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ getValue }) => <Badge status={getValue() as MachineStatus} />,
  },
];

export function MachineDirectory() {
  const navigate = useNavigate();
  const pagination = useServerPagination(20);
  const { pageIndex, pageSize, resetPage, setPageIndex, setPageSize } =
    pagination;

  const [filterDraft, setFilterDraft] = useState<MachineDirectoryFilterDraft>(
    EMPTY_MACHINE_DIRECTORY_FILTER_DRAFT,
  );
  const [appliedFilters, setAppliedFilters] =
    useState<MachineDirectoryFilterDraft>(EMPTY_MACHINE_DIRECTORY_FILTER_DRAFT);

  const { data: modelOptions, isLoading: isLoadingModels } =
    useFleetModelOptions();
  const { data: customerOptions, isLoading: isLoadingCustomers } =
    useFleetCustomerOptions();

  const modelSelectOptions: Option[] = useMemo(
    () =>
      (modelOptions ?? []).map((model) => ({
        value: model.modelId,
        label: model.modelName,
      })),
    [modelOptions],
  );

  const customerSelectOptions: Option[] = useMemo(
    () =>
      (customerOptions ?? []).map((customer) => ({
        value: customer.custCode,
        label: customer.custCode,
      })),
    [customerOptions],
  );

  // Every filter has an "is this set" check of its own shape (array vs.
  // string), so there's no single boolean to reuse from elsewhere —
  // unlike Fleet Map's canApply (which only ever gates "has anything been
  // typed/picked"), this one isn't skipped: filters here are genuinely
  // optional, so Apply is never disabled, just a no-op if nothing changed.
  const handleApply = () => {
    setAppliedFilters(filterDraft);
    resetPage();
  };

  const handleClearAll = () => {
    setFilterDraft(EMPTY_MACHINE_DIRECTORY_FILTER_DRAFT);
    setAppliedFilters(EMPTY_MACHINE_DIRECTORY_FILTER_DRAFT);
    resetPage();
  };

  const filters: MachineDirectoryFilters = {
    custCodes: appliedFilters.customers.map((option) => option.value),
    modelIds: appliedFilters.models.map((option) => option.value),
    classifications: appliedFilters.classifications.map(
      (option) => option.value as FleetClassification,
    ),
    statuses: appliedFilters.statuses.map(
      (option) => option.value as MachineStatus,
    ),
    page: pageIndex + 1, // backend is 1-based, TanStack Table is 0-based
    pageSize,
  };

  const { data, isLoading, isFetching, error } = useMachineDirectory(filters);

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section aria-label="Machine directory">
      <MachineDirectoryFilterBar
        draft={filterDraft}
        onDraftChange={(patch) =>
          setFilterDraft((current) => ({ ...current, ...patch }))
        }
        onApply={handleApply}
        onClearAll={handleClearAll}
        canApply
        modelOptions={modelSelectOptions}
        customerOptions={customerSelectOptions}
        isLoadingOptions={isLoadingModels || isLoadingCustomers}
      />

      <TableListing
        data={rows}
        columns={COLUMNS}
        loading={isLoading || isFetching}
        error={error ? "Couldn't load machines." : undefined}
        emptyTitle="No machines found"
        emptyDescription="Try adjusting the filters above."
        manualPagination
        pageIndex={pageIndex}
        pageSize={pageSize}
        pageCount={pageCount}
        onPageChange={setPageIndex}
        onPageSizeChange={setPageSize}
        getRowId={(row) => row.machineSerialNumber}
        onRowClick={(row) =>
          navigate(`/machine-telemetry/machines/${row.machineSerialNumber}`)
        }
        ariaLabel="Machine directory"
      />
    </section>
  );
}

export default MachineDirectory;
