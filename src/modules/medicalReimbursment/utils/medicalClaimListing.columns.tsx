import type { ColumnDef } from "@tanstack/react-table";
import { BellRing, Eye, Send } from "lucide-react";
import { NavLink } from "react-router-dom";

import Button from "../../../components/common/Button";
import { Badge } from "../../../components/common/Badge";
import type {
	MedicalClaimListingRow,
	MedicalClaimListingTab,
} from "../types/medicalClaimListing.types";
import { describeSla } from "./claimReview.constants";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
	style: "currency",
	currency: "INR",
	maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
	day: "2-digit",
	month: "short",
	year: "numeric",
});

const formatDate = (value: string): string => {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
};

/** Statuses an administrator can send an expedite reminder for. */
const isRemindable = (status: string) =>
	[
		"AWAITING_EX_EMPLOYEE",
		"IN_PROGRESS",
		"RECOMMENDED_FOR_PAYMENT",
		"CLARIFICATION_REQUESTED",
	].includes(status);

/** Awaiting claims open the initiation view (with Re-send link); others the claim view. */
export const getMedicalClaimRowRoute = (row: Pick<MedicalClaimListingRow, "id" | "status">) =>
	row.status === "AWAITING_EX_EMPLOYEE"
		? `/medi-claim/initiation/${row.id}/view`
		: `/medi-claim/${row.id}/view`;

const SLA_TONE_CLASS: Record<"danger" | "warning" | "info", string> = {
	danger: "text-red-700 font-medium",
	warning: "text-amber-700",
	info: "text-iron",
};

export const getMedicalClaimListingColumns = ({
	onView,
	onRemind,
	remindingId,
	tab = "claims",
}: {
	onView: (row: MedicalClaimListingRow) => void;
	/** Administrators: expedite reminder (shown on rows that can be reminded). */
	onRemind?: (row: MedicalClaimListingRow) => void;
	remindingId?: string | null;
	tab?: MedicalClaimListingTab;
}): ColumnDef<MedicalClaimListingRow>[] => {
	const isInitiationTab = tab === "initiation";
	// "All claims" (administrators) now links into each claim too.
	const isReadOnly = false;

	const columns: ColumnDef<MedicalClaimListingRow>[] = [
		{
			accessorKey: "referenceNumber",
			header: "Reference Number",
			meta: {
				headerClassName: "vendor-reference-number",
				cellClassName: "vendor-reference-number",
			},
			cell: ({ row }) =>
				isReadOnly ? (
					<span>{row.original.referenceNumber || "--"}</span>
				) : (
					<NavLink to={getMedicalClaimRowRoute(row.original)} className="epc-number-link">
						{row.original.referenceNumber || "--"}
					</NavLink>
				),
		},
		{ accessorKey: "employeeName", header: "Employee Name" },
		{ accessorKey: "ticketNumber", header: "Ticket No." },
	];

	if (isInitiationTab) {
		columns.push(
			{ accessorKey: "email", header: "Email" },
			{ accessorKey: "mobile", header: "Mobile" },
		);
	} else {
		columns.push(
			{ accessorKey: "grade", header: "Grade" },
			{
				accessorKey: "totalClaimed",
				header: "Claimed Amount",
				meta: { headerClassName: "text-right", cellClassName: "text-right" },
				cell: ({ row }) => (
					<span className="tabular-nums">
						{currencyFormatter.format(row.original.totalClaimed)}
					</span>
				),
			},
			{
				accessorKey: "totalApproved",
				header: "Approved Amount",
				meta: { headerClassName: "text-right", cellClassName: "text-right" },
				cell: ({ row }) =>
					row.original.totalApproved === null ? (
						<span className="text-iron">--</span>
					) : (
						<span className="flex flex-col items-end">
							<span className="tabular-nums">
								{currencyFormatter.format(row.original.totalApproved)}
							</span>
							{row.original.rejectedBillCount ? (
								<span className="text-xs text-red-700">
									{row.original.rejectedBillCount} bill
									{row.original.rejectedBillCount === 1 ? "" : "s"} rejected
								</span>
							) : null}
						</span>
					),
			},
			{
				accessorKey: "pendingOn",
				header: "Pending On",
				cell: ({ row }) => (
					<span className="flex max-w-56 flex-col">
						<span className="truncate" title={row.original.pendingOn}>
							{row.original.pendingOn}
						</span>
						{row.original.currentStage ? (
							<span className="truncate text-xs text-muted">
								{row.original.currentStage}
							</span>
						) : null}
					</span>
				),
			},
			{
				id: "sla",
				header: "Approval SLA",
				enableSorting: false,
				cell: ({ row }) => {
					const sla = describeSla(row.original.sla);
					return sla ? (
						<span className={`whitespace-nowrap text-sm ${SLA_TONE_CLASS[sla.tone]}`}>
							{sla.label}
						</span>
					) : (
						<span className="text-iron">--</span>
					);
				},
			},
		);
	}

	columns.push(
		{
			accessorKey: "status",
			header: "Status",
			cell: ({ row }) => (
				<Badge status={row.original.status} text={row.original.statusLabel} />
			),
		},
		{
			accessorKey: "createdAt",
			header: isInitiationTab ? "Link Sent On" : "Created On",
			cell: ({ row }) => formatDate(row.original.createdAt),
		},
	);

	if (!isReadOnly) {
		columns.push({
			id: "actions",
			header: "Actions",
			enableSorting: false,
			cell: ({ row }) => {
				const awaiting = row.original.status === "AWAITING_EX_EMPLOYEE";
				const reminding = remindingId === row.original.id;
				return (
					<div className="flex items-center gap-1.5">
						<Button
							type="button"
							text={awaiting ? "Manage" : "View"}
							Icon={awaiting ? Send : Eye}
							iconPosition="left"
							iconSize={16}
							appearance="standard"
							variant="outline"
							size="sm"
							onClick={() => onView(row.original)}
						/>
						{onRemind && row.original.canRemind && isRemindable(row.original.status) ? (
							<Button
								type="button"
								Icon={BellRing}
								appearance="icon"
								variant="outline"
								size="sm"
								disabled={reminding}
								aria-label={`Send a reminder for ${row.original.referenceNumber}`}
								isTooltip={
									row.original.lastReminderAt
										? `Send reminder (last sent ${new Date(row.original.lastReminderAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })})`
										: "Send a reminder to expedite"
								}
								onClick={() => onRemind(row.original)}
							/>
						) : null}
					</div>
				);
			},
		});
	}

	return columns;
};
