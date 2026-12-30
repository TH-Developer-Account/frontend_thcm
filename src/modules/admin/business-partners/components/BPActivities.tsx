import React from "react";
import type { ColumnDef, PaginationState } from "@tanstack/react-table";

import DataTable from "../../../../components/ui/tables/DataTable/DataTable";
import { useBusinessPartnerActivities } from "../hooks/useBusinessPartnerQueries";
import type { BPActivity } from "../utils/bp.types";

const PAGE_SIZE = 20;
const ACTIVITY_WINDOW_DAYS = 90;

const toISODateString = (date: Date): string => date.toISOString().slice(0, 10);

// Last 90 days by default, per the user's confirmed answer for this tab.
// Kept as a plain function (not a hook) — it's a pure date calculation, no
// reason to recompute it as a useState/useEffect pair.
const getDefaultDateRange = (): { fromDate: string; toDate: string } => {
  const toDate = new Date();
  const fromDate = new Date(toDate);
  fromDate.setDate(fromDate.getDate() - ACTIVITY_WINDOW_DAYS);
  return {
    fromDate: toISODateString(fromDate),
    toDate: toISODateString(toDate),
  };
};

const columns: ColumnDef<BPActivity>[] = [
  {
    id: "activityTypeName",
    header: "Type",
    accessorFn: (activity) => activity.activityTypeName ?? "",
    cell: ({ row }) => <span>{row.original.activityTypeName || "--"}</span>,
  },
  {
    id: "activityStatusName",
    header: "Status",
    accessorFn: (activity) => activity.activityStatusName ?? "",
    cell: ({ row }) => <span>{row.original.activityStatusName || "--"}</span>,
  },
  {
    id: "plannedDateTime",
    header: "Planned",
    accessorFn: (activity) => activity.plannedDateTime ?? "",
    cell: ({ row }) => <span>{row.original.plannedDateTime || "--"}</span>,
  },
  {
    id: "contact",
    header: "Contact",
    enableSorting: false,
    cell: ({ row }) => (
      <span>
        {row.original.contactName || "--"}
        {row.original.contactNo ? ` (${row.original.contactNo})` : ""}
      </span>
    ),
  },
  {
    id: "assignedUserName",
    header: "Assigned To",
    accessorFn: (activity) => activity.assignedUserName ?? "",
    cell: ({ row }) => <span>{row.original.assignedUserName || "--"}</span>,
  },
  {
    id: "remarks",
    header: "Remarks",
    enableSorting: false,
    cell: ({ row }) => <span>{row.original.remarks || "--"}</span>,
  },
];

type BPActivitiesProps = {
  businessPartnerId: string;
};

const BPActivities = ({ businessPartnerId }: BPActivitiesProps) => {
  const { fromDate, toDate } = React.useMemo(getDefaultDateRange, []);

  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });

  const { data, isLoading, isFetching } = useBusinessPartnerActivities(
    businessPartnerId,
    {
      fromDate,
      toDate,
      // Mobility's page numbers are 1-based; tanstack's are 0-based.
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

  if (!isLoading && data && !data.resolvable) {
    return (
      <div className="bp-people">
        <p className="bp-people-id">
          Activities can&apos;t be looked up for this business partner — it has
          no S4 ID on file.
        </p>
      </div>
    );
  }

  const pageCount = data
    ? Math.max(1, Math.ceil(data.totalCount / pagination.pageSize))
    : 1;

  return (
    <div className="bp-people" aria-busy={isLoading || isFetching}>
      <DataTable<BPActivity>
        data={data?.rows ?? []}
        columns={columns}
        getRowId={(activity) => String(activity.activityId)}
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
        ariaLabel="Mobility activities for this business partner"
        emptyTitle="No activities found"
        emptyDescription={`No activities in the last ${ACTIVITY_WINDOW_DAYS} days.`}
      />

      {isFetching && !isLoading ? (
        <span className="sr-only" role="status" aria-live="polite">
          Refreshing activities
        </span>
      ) : null}
    </div>
  );
};

export default BPActivities;
