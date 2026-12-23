import { useMemo, type ReactNode } from "react";
import { Eye, KeyRound, Mail, Pencil, Send } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";

import ActionMenu, {
	type ActionMenuItem,
} from "../../../components/common/ActionMenu";
import Card from "../../../components/common/Card";
import Button from "../../../components/common/Button";
import { Badge } from "../../../components/common/Badge";
import { Alert } from "../../../components/common/Alert";
import { SearchInput } from "../../../components/forms/SearchInput";
import { FilterTabs } from "../../../components/ui/FilterTabs";
import DataTable from "../../../components/ui/tables/DataTable/DataTable";
import DataTableSkeleton from "../../../components/ui/tables/Skeletons/DataTableSkeleton";

import type {
	EnrollmentListTab,
	EnrollmentRow,
	EnrollmentTabCounts,
} from "../types/medicalEnrollment.types";
import {
	COUNT_KEY_BY_TAB,
	ENROLLMENT_STATUS_LABEL,
	ENROLLMENT_STATUS_VARIANT,
	ENROLLMENT_TAB_ITEMS,
	MISSING_FIELD_LABEL,
} from "../utils/medicalEnrollment.constants";

const currency = new Intl.NumberFormat("en-IN", {
	style: "currency",
	currency: "INR",
	maximumFractionDigits: 0,
});

const toMoney = (value: string | number | null | undefined): string => {
	if (value === null || value === undefined || value === "") return "—";
	const number = Number(value);
	return Number.isFinite(number) ? currency.format(number) : "—";
};

type ColumnHandlers = {
	canInitiate: boolean;
	initiatingId?: string;
	onInitiate: (row: EnrollmentRow) => void;
	onEdit: (row: EnrollmentRow) => void;
	onView: (row: EnrollmentRow) => void;
	onResend: (row: EnrollmentRow) => void;
	/** Administrators only: correct a locked email / mobile. */
	onChangeContact?: (row: EnrollmentRow) => void;
};

const getColumns = ({
	canInitiate,
	initiatingId,
	onInitiate,
	onEdit,
	onView,
	onResend,
	onChangeContact,
}: ColumnHandlers): ColumnDef<EnrollmentRow>[] => [
	{
		accessorKey: "ticketNumber",
		header: "Ticket No.",
		meta: { emphasis: true },
	},
	{ accessorKey: "employeeName", header: "Name", meta: { truncate: true } },
	{
		accessorKey: "grade",
		header: "Grade",
		cell: ({ row }) => row.original.grade || "—",
	},
	{
		id: "contact",
		header: "Email / Mobile",
		cell: ({ row }) => {
			const { email, mobile, missing } = row.original;
			return (
				<div className="flex flex-col text-xs">
					<span className={email ? "" : "text-red-600"}>
						{email || "Email missing"}
					</span>
					<span className={mobile ? "text-muted" : "text-red-600"}>
						{mobile || "Mobile missing"}
					</span>
					{missing.length > 0 ? (
						<span className="sr-only">Needs fixing</span>
					) : null}
				</div>
			);
		},
	},
	/* Spouse cover column paused (spouse details now come from the retiree profile).
	{
		id: "spouse",
		header: "Spouse cover",
		cell: ({ row }) =>
			row.original.spouseCovered ? (
				<span title={row.original.spouseName ?? undefined}>
					Yes{row.original.spouseName ? ` · ${row.original.spouseName}` : ""}
				</span>
			) : (
				"No"
			),
	}, */
	{
		id: "premium",
		header: "Premium",
		meta: { numeric: true },
		cell: ({ row }) => (
			<span className="tabular-nums">
				{toMoney(row.original.premiumAmount)}
			</span>
		),
	},
	{
		id: "remainingStandard",
		header: "Non-hospitalisation left",
		meta: { numeric: true },
		cell: ({ row }) => {
			const remaining = row.original.remaining;
			if (!remaining)
				return (
					<span className="text-xs text-muted" title="No grade limit found">
						—
					</span>
				);
			// MD grade: no limit, so no balance is shown.
			if (remaining.unlimited)
				return (
					<span className="text-xs text-muted" title={`Grade ${remaining.grade}: every bill is processed`}>
						No limit
					</span>
				);
			return (
				<div className="flex flex-col items-end text-xs tabular-nums">
					<span className="text-sm">{toMoney(remaining.remaining)}</span>
					<span
						className="text-muted"
						title={`Limit ${toMoney(remaining.annualCap)}, used ${toMoney(remaining.used)}, on hold ${toMoney(remaining.held)}`}
					>
						of {toMoney(remaining.annualCap)}
					</span>
				</div>
			);
		},
	},
	{
		id: "remainingHospitalisation",
		header: "Hospitalisation left",
		meta: { numeric: true },
		cell: ({ row }) => {
			const hospitalisation = row.original.remaining?.hospitalisation;
			// Only EG grades have a hospitalisation limit.
			if (!hospitalisation)
				return (
					<span className="text-xs text-muted" title="Not an EG grade">
						—
					</span>
				);
			return (
				<div className="flex flex-col items-end text-xs tabular-nums">
					<span className="text-sm">{toMoney(hospitalisation.remaining)}</span>
					<span
						className="text-muted"
						title={`Limit ${toMoney(hospitalisation.annualCap)}, used ${toMoney(hospitalisation.used)}, on hold ${toMoney(hospitalisation.held)}`}
					>
						of {toMoney(hospitalisation.annualCap)}
					</span>
				</div>
			);
		},
	},
	{
		id: "status",
		header: "Status",
		cell: ({ row }) => {
			const { status, claimCount } = row.original;
			return (
				<div className="flex flex-col items-start gap-1">
					<Badge
						variant={ENROLLMENT_STATUS_VARIANT[status]}
						text={ENROLLMENT_STATUS_LABEL[status]}
					/>
					{claimCount > 1 ? (
						<span className="text-[11px] text-muted">{claimCount} claims</span>
					) : null}
				</div>
			);
		},
	},
	{
		id: "actions",
		header: "Actions",
		enableSorting: false,
		cell: ({ row }) => {
			const item = row.original;
			const busy = initiatingId === item.id;
			const missingText = item.missing
				.map((field) => MISSING_FIELD_LABEL[field] ?? field)
				.join(" and ");
			// HR initiates a retiree once a year. After the first claim the
			// retiree starts further claims from the portal, so there is no
			// "start another" here (a fully expired list can be started again).
			const canStart =
				item.status === "NOT_INITIATED" || item.status === "EXPIRED";
			const baseLabel = "Initiate claim";

			const actions: ActionMenuItem<EnrollmentRow>[] = [
				{
					id: "initiate",
					label: item.canInitiate
						? baseLabel
						: `${baseLabel} (add ${missingText})`,
					Icon: Send,
					hidden: !canInitiate || !canStart,
					disabled: !item.canInitiate || busy,
					onClick: onInitiate,
				},
				{
					id: "resend",
					label: "Re-send link",
					Icon: Mail,
					hidden: item.latestClaim?.status !== "AWAITING_EX_EMPLOYEE",
					onClick: onResend,
				},
				{
					id: "view",
					label: "View claim",
					Icon: Eye,
					hidden: !item.latestClaim,
					onClick: onView,
				},
				{
					id: "edit",
					label: "Edit details",
					Icon: Pencil,
					onClick: onEdit,
				},
				{
					id: "change-contact",
					label: "Change email / mobile",
					Icon: KeyRound,
					hidden: !onChangeContact || item.claimCount === 0,
					onClick: (row) => onChangeContact?.(row),
				},
			];

			return (
				<ActionMenu<EnrollmentRow>
					row={item}
					actions={actions}
					ariaLabel={`Actions for ${item.employeeName}`}
				/>
			);
		},
	},
];

type EnrollmentListingTableProps = {
	tab: EnrollmentListTab;
	onTabChange: (tab: EnrollmentListTab) => void;
	counts: EnrollmentTabCounts | null;
	search: string;
	onSearchChange: (value: string) => void;
	rows: EnrollmentRow[];
	isLoading: boolean;
	isFetching: boolean;
	isError: boolean;
	errorMessage?: string;
	onRetry: () => void;
	pageIndex: number;
	pageSize: number;
	pageCount: number;
	onPageChange: (pageIndex: number) => void;
	onPageSizeChange: (pageSize: number) => void;
	/** Only the current year can be initiated. */
	canInitiate: boolean;
	initiatingId?: string;
	onInitiate: (row: EnrollmentRow) => void;
	onEdit: (row: EnrollmentRow) => void;
	onView: (row: EnrollmentRow) => void;
	onResend: (row: EnrollmentRow) => void;
	/** Administrators only. Omit for everyone else. */
	onChangeContact?: (row: EnrollmentRow) => void;
	/** Shown instead of the empty message when the year has no list yet. */
	yearLabel: string;
	/** Extra controls in the card header, left of the search (year picker, Initiate all). */
	toolbar?: ReactNode;
};

const SKELETON_ROWS = 8;

export default function EnrollmentListingTable({
	tab,
	onTabChange,
	counts,
	search,
	onSearchChange,
	rows,
	isLoading,
	isFetching,
	isError,
	errorMessage,
	onRetry,
	pageIndex,
	pageSize,
	pageCount,
	onPageChange,
	onPageSizeChange,
	canInitiate,
	initiatingId,
	onInitiate,
	onEdit,
	onView,
	onResend,
	onChangeContact,
	yearLabel,
	toolbar,
}: EnrollmentListingTableProps) {
	const columns = useMemo(
		() =>
			getColumns({
				canInitiate,
				initiatingId,
				onInitiate,
				onEdit,
				onView,
				onResend,
				onChangeContact,
			}),
		[
			canInitiate,
			initiatingId,
			onChangeContact,
			onEdit,
			onInitiate,
			onResend,
			onView,
		],
	);

	const tabs = useMemo(
		() =>
			ENROLLMENT_TAB_ITEMS.map((item) => ({
				...item,
				count: counts ? counts[COUNT_KEY_BY_TAB[item.value]] : undefined,
			})),
		[counts],
	);

	const listIsEmpty = counts !== null && counts.all === 0;

	return (
		<Card
			title={
				<FilterTabs
					id="enrollment-filter-tabs"
					ariaLabel="Filter the retiree list"
					items={tabs}
					value={tab}
					onChange={onTabChange}
					className="border-b-none px-0 py-0"
					variant="underline"
				/>
			}
			headerClassName="border-none pb-3"
			actions={
				<div className="flex flex-row flex-wrap items-end gap-2">{toolbar}</div>
			}
			secondaryHeader={
				<SearchInput
					value={search}
					onChange={onSearchChange}
					placeholder="Search by name, ticket, email or mobile"
				/>
			}
		>
			<section
				aria-labelledby="enrollment-filter-tabs"
				aria-busy={isLoading || isFetching}
			>
				{isLoading ? (
					<DataTableSkeleton
						rows={SKELETON_ROWS}
						columns={columns.length}
						showPagination
					/>
				) : isError ? (
					<div className="flex flex-col items-start gap-3 p-4">
						<Alert
							type="banner"
							variant="error"
							title="Unable to load the retiree list"
							description={errorMessage ?? "Please try again."}
						/>
						<Button
							type="button"
							text="Retry"
							size="sm"
							appearance="standard"
							variant="outline"
							onClick={onRetry}
						/>
					</div>
				) : (
					<DataTable<EnrollmentRow>
						data={rows}
						columns={columns}
						loading={false}
						manualPagination
						pageIndex={pageIndex}
						pageSize={pageSize}
						pageCount={pageCount}
						onPageChange={onPageChange}
						onPageSizeChange={onPageSizeChange}
						scrollTargetId="medical-enrollment-table-scroll"
						emptyTitle={
							listIsEmpty ? `No list for ${yearLabel} yet` : "No retirees found"
						}
						emptyDescription={
							listIsEmpty
								? "Use the card above to upload this year's Excel list or add a retiree."
								: search
									? "No retiree matches this search."
									: "Nobody is in this tab right now."
						}
					/>
				)}
				{isFetching && !isLoading ? (
					<span className="sr-only" role="status" aria-live="polite">
						Refreshing the retiree list
					</span>
				) : null}
			</section>
		</Card>
	);
}
