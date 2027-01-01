import React from "react";
import type { ColumnDef, PaginationState } from "@tanstack/react-table";
import { useNavigate } from "react-router-dom";

import { Badge } from "../../../../components/common/Badge";
import DataTable from "../../../../components/ui/tables/DataTable/DataTable";
import { useBusinessPartnerMachines } from "../hooks/useBusinessPartnerQueries";
import type { BPMachine, MachineStatus } from "../utils/bp.types";

const PAGE_SIZE = 25;

const FALLBACK_VALUE = "--";

// Machine-detail route already exists (machine-telemetry module owns it) —
// this tab only links to it, it does not duplicate any machine-detail UI.
const getMachineDetailPath = (machineSerialNumber: string): string =>
  `/machine-telemetry/machines/${machineSerialNumber}`;

// Health-status tone/label, separate from the (now-removed) mcStatus
// column this table used to also show — an unrelated, free-text BP-level
// machine-control status. Computed locally rather than added to
// components/common/status.ts's central STATUS_TONES map — that file
// owns workflow/approval statuses; machine health is a different,
// unrelated status vocabulary.
const MACHINE_STATUS_BADGE: Record<
  MachineStatus,
  { label: string; variant: "success" | "warning" | "danger" }
> = {
  healthy: { label: "Healthy", variant: "success" },
  stale: { label: "Stale", variant: "warning" },
  never_reported: { label: "Never Reported", variant: "danger" },
};

// Plain date formatting, no time-of-day — matches formatJoinedOn's
// approach on the BP Analytics page (en-IN, short month) rather than
// inventing a second date format in this module.
function formatDateOnly(value: string | null): string {
  if (!value) return FALLBACK_VALUE;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return FALLBACK_VALUE;
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// HMR is a cumulative lifetime reading (hours), not a duration to format —
// just a plain number with its unit, same reasoning UtilizationChart's
// header comment gives for never plotting it alongside dailyOperationHrs.
function formatHmr(value: number | null): string {
  if (value === null) return FALLBACK_VALUE;
  return `${value.toLocaleString("en-IN")} hrs`;
}

type MachinesColumnOptions = {
  onOpenMachine: (machineSerialNumber: string) => void;
};

// Column set/order per request: Serial Number, Model, HMR, Pincode,
// Service Dealer Description, Warranty Start, Warranty Description, Last
// Reported, Health. Plant, Location, Warranty End and the free-text
// Status (mcStatus) columns that used to sit among these are dropped
// entirely, not just reordered.
const getColumns = ({
  onOpenMachine,
}: MachinesColumnOptions): ColumnDef<BPMachine>[] => [
  {
    id: "machineSerialNumber",
    header: "Serial Number",
    accessorFn: (machine) => machine.machineSerialNumber,
    cell: ({ row }) => (
      <button
        type="button"
        className="bp-people-link"
        onClick={() => onOpenMachine(row.original.machineSerialNumber)}
      >
        {row.original.machineSerialNumber}
      </button>
    ),
  },
  {
    id: "modelName",
    header: "Model",
    accessorFn: (machine) => machine.modelName ?? "",
    cell: ({ row }) => <span>{row.original.modelName || FALLBACK_VALUE}</span>,
  },
  {
    id: "hmr",
    header: "HMR",
    accessorFn: (machine) => machine.hmr ?? "",
    cell: ({ row }) => <span>{formatHmr(row.original.hmr)}</span>,
  },
  {
    id: "pincode",
    header: "Pincode",
    accessorFn: (machine) => machine.pincode ?? "",
    cell: ({ row }) => <span>{row.original.pincode || FALLBACK_VALUE}</span>,
  },
  {
    id: "serviceDealerDesc",
    header: "Service Dealer Description",
    accessorFn: (machine) => machine.serviceDealerDesc ?? "",
    cell: ({ row }) => (
      <span>{row.original.serviceDealerDesc || FALLBACK_VALUE}</span>
    ),
  },
  {
    id: "warrantyStart",
    header: "Warranty Start",
    accessorFn: (machine) => machine.warrantyStart ?? "",
    cell: ({ row }) => (
      <span>{formatDateOnly(row.original.warrantyStart)}</span>
    ),
  },
  {
    id: "warrantyText",
    header: "Warranty Description",
    accessorFn: (machine) => machine.warrantyText ?? "",
    cell: ({ row }) => (
      <span>{row.original.warrantyText || FALLBACK_VALUE}</span>
    ),
  },
  {
    id: "lastReportedAt",
    header: "Last Reported",
    accessorFn: (machine) => machine.lastReportedAt ?? "",
    cell: ({ row }) => (
      <span>{formatDateOnly(row.original.lastReportedAt)}</span>
    ),
  },
  {
    id: "health",
    header: "Health",
    accessorFn: (machine) => machine.status,
    cell: ({ row }) => {
      const badge = MACHINE_STATUS_BADGE[row.original.status];
      return <Badge variant={badge.variant}>{badge.label}</Badge>;
    },
  },
];

type BPMachinesProps = {
  businessPartnerId: string;
};

const BPMachines = ({ businessPartnerId }: BPMachinesProps) => {
  const navigate = useNavigate();

  const onOpenMachine = React.useCallback(
    (machineSerialNumber: string) => {
      navigate(getMachineDetailPath(machineSerialNumber));
    },
    [navigate],
  );

  const columns = React.useMemo(
    () => getColumns({ onOpenMachine }),
    [onOpenMachine],
  );

  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });

  const { data, isLoading, isFetching } = useBusinessPartnerMachines(
    businessPartnerId,
    {
      // Backend pages are 1-based; tanstack's are 0-based.
      pageNumber: pagination.pageIndex + 1,
      pageSize: pagination.pageSize,
    },
  );

  const handlePageChange = React.useCallback((pageIndex: number) => {
    setPagination((current) => ({ ...current, pageIndex }));
  }, []);

  const handlePageSizeChange = React.useCallback((pageSize: number) => {
    setPagination({ pageIndex: 0, pageSize });
  }, []);

  const pageCount = data
    ? Math.max(1, Math.ceil(data.totalCount / pagination.pageSize))
    : 1;

  return (
    <div className="bp-people" aria-busy={isLoading || isFetching}>
      <DataTable<BPMachine>
        data={data?.rows ?? []}
        columns={columns}
        getRowId={(machine) => machine.machineSerialNumber}
        loading={isLoading}
        enableSorting
        manualSorting={false}
        enablePagination
        manualPagination
        pageIndex={pagination.pageIndex}
        pageSize={pagination.pageSize}
        pageCount={pageCount}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        minWidth="lg"
        ariaLabel="Machines for this business partner"
        emptyTitle="No machines found"
        emptyDescription="No machines are linked to this business partner."
      />

      {isFetching && !isLoading ? (
        <span className="sr-only" role="status" aria-live="polite">
          Refreshing machines
        </span>
      ) : null}
    </div>
  );
};

export default BPMachines;
