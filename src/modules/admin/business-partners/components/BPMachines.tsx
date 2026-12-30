import React from "react";
import type { ColumnDef, PaginationState } from "@tanstack/react-table";
import { useNavigate } from "react-router-dom";

import { Badge } from "../../../../components/common/Badge";
import DataTable from "../../../../components/ui/tables/DataTable/DataTable";
import { useBusinessPartnerMachines } from "../hooks/useBusinessPartnerQueries";
import type { BPMachine, MachineStatus } from "../utils/bp.types";

const PAGE_SIZE = 25;

// Machine-detail route already exists (machine-telemetry module owns it) —
// this tab only links to it, it does not duplicate any machine-detail UI.
const getMachineDetailPath = (machineSerialNumber: string): string =>
  `/machine-telemetry/machines/${machineSerialNumber}`;

// Health-status tone/label, separate from the existing mcStatus column
// below (an unrelated, free-text BP-level machine-control status).
// Computed locally rather than added to components/common/status.ts's
// central STATUS_TONES map — that file owns workflow/approval statuses;
// machine health is a different, unrelated status vocabulary.
const MACHINE_STATUS_BADGE: Record<
  MachineStatus,
  { label: string; variant: "success" | "warning" | "danger" }
> = {
  healthy: { label: "Healthy", variant: "success" },
  stale: { label: "Stale", variant: "warning" },
  never_reported: { label: "Never Reported", variant: "danger" },
};

type MachinesColumnOptions = {
  onOpenMachine: (machineSerialNumber: string) => void;
};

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
    cell: ({ row }) => <span>{row.original.modelName || "--"}</span>,
  },
  {
    id: "plant",
    header: "Plant",
    accessorFn: (machine) => machine.plant ?? "",
    cell: ({ row }) => <span>{row.original.plant || "--"}</span>,
  },
  {
    id: "siteLocation",
    header: "Site Location",
    accessorFn: (machine) => machine.siteLocation ?? "",
    cell: ({ row }) => <span>{row.original.siteLocation || "--"}</span>,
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
  {
    id: "mcStatus",
    header: "Status",
    accessorFn: (machine) => machine.mcStatus ?? "",
    cell: ({ row }) =>
      row.original.mcStatus ? (
        <Badge variant="info">{row.original.mcStatus}</Badge>
      ) : (
        <span>--</span>
      ),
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
