// components/AllBillColumnsModal.tsx
// Full-screen, read-only table with EVERY bill column (the Claim Heads table
// on the page shows only the important ones).

import { Modal } from "../../../components/common/Modal";
import { FileUploadField } from "../../../components/ui/FileUpload/FileUploadField";
import SimpleViewTable, {
	type SimpleTableColumn,
} from "../../../components/ui/tables/SimpleViewTable";
import { formatDate } from "../../../utils/format";
import {
	OPHTHALMIC_CLAIM_HEAD,
	PATIENT_OPTIONS,
	getClaimHeadLabel,
} from "../utils/claimHead.constants";
import {
	resolveApprovedAmount,
	useReimbursementClaimFormContext,
} from "../hooks/useReimbursementClaimForm";
import type { ClaimHeadRow } from "../types/reimbursementClaim.types";
import { BillDecisionBadge } from "./BillDetailsModal";

const inr = (value: number) =>
	`₹ ${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const approvedOf = (row: ClaimHeadRow) =>
	row.approvalStatus === "APPROVED" && !row.decisionLocked
		? Number(resolveApprovedAmount(row) || 0)
		: 0;

type AllBillColumnsModalProps = {
	open: boolean;
	onClose: () => void;
	onOpenBill: (billId: string) => void;
};

export const AllBillColumnsModal = ({ open, onClose, onOpenBill }: AllBillColumnsModalProps) => {
	const { savedClaims, hideReviewColumns, allowsHospitalisation: isEgGrade } =
		useReimbursementClaimFormContext();

	const columns: SimpleTableColumn<ClaimHeadRow>[] = [
		{
			key: "sno",
			header: "S.No",
			minWidth: 56,
			render: (_row, index) => (
				<button
					type="button"
					className="font-medium text-brand underline-offset-2 hover:underline"
					onClick={() => onOpenBill(_row.id)}
					aria-label={`Open bill ${index + 1}`}
				>
					{index + 1}
				</button>
			),
			footer: "Total",
		},
		{
			key: "claimHead",
			header: "Claim Head",
			minWidth: 150,
			render: (row) => getClaimHeadLabel(row.claimHead),
		},
		...(isEgGrade
			? [
					{
						key: "patient",
						header: "Patient",
						minWidth: 90,
						render: (row: ClaimHeadRow) =>
							row.claimHead === OPHTHALMIC_CLAIM_HEAD
								? (PATIENT_OPTIONS.find((option) => option.value === row.patient)?.label ?? "--")
								: "--",
					},
				]
			: []),
		{ key: "billNo", header: "Bill No.", minWidth: 110, render: (row) => row.billNumber || "--" },
		{
			key: "billName",
			header: "Description",
			minWidth: 200,
			render: (row) => <span className="whitespace-normal">{row.billName || "--"}</span>,
		},
		{
			key: "billDate",
			header: "Bill Date",
			minWidth: 110,
			render: (row) => <span className="whitespace-nowrap">{formatDate(row.billDate)}</span>,
		},
		{
			key: "attachment",
			header: "Attachment",
			minWidth: 200,
			render: (row) =>
				row.attachment ? (
					<FileUploadField
						label=""
						kind="mediclaimDocument"
						value={row.attachment}
						onChange={() => undefined}
						readonly
						showActions
						previewVariant="line"
						inputName={`all-columns-attachment-${row.id}`}
					/>
				) : (
					"--"
				),
		},
		{
			key: "amount",
			header: "Claimed",
			minWidth: 120,
			render: (row) => <span className="whitespace-nowrap">{inr(Number(row.amount || 0))}</span>,
			footer: (rows) => inr(rows.reduce((sum, row) => sum + Number(row.amount || 0), 0)),
		},
		...(!hideReviewColumns
			? [
					{
						key: "approved",
						header: "Approved",
						minWidth: 120,
						render: (row: ClaimHeadRow) => (
							<span className="whitespace-nowrap">
								{row.approvalStatus === "PENDING" && !row.decisionLocked ? "--" : inr(approvedOf(row))}
							</span>
						),
						footer: (rows: ClaimHeadRow[]) => inr(rows.reduce((sum, row) => sum + approvedOf(row), 0)),
					},
					{
						key: "decision",
						header: "Decision",
						minWidth: 130,
						render: (row: ClaimHeadRow) => <BillDecisionBadge row={row} />,
					},
					{
						key: "remarks",
						header: "Remarks",
						minWidth: 220,
						render: (row: ClaimHeadRow) => (
							<span className="whitespace-normal">{row.remarks?.trim() || "--"}</span>
						),
					},
					{
						key: "earlier",
						header: "Earlier review",
						minWidth: 220,
						render: (row: ClaimHeadRow) => (
							<span className="whitespace-normal text-xs text-muted">{row.previousReview || "--"}</span>
						),
					},
				]
			: []),
	];

	return (
		<Modal
			open={open}
			size="full"
			title="All bill details"
			description={`${savedClaims.length} bill${savedClaims.length === 1 ? "" : "s"} — click a number to open that bill.`}
			onClose={onClose}
			ariaLabel="All bill details"
		>
			<div className="p-4">
				<SimpleViewTable<ClaimHeadRow>
					data={savedClaims}
					columns={columns}
					getRowId={(row) => row.id}
					rowClassName={(row) =>
						row.approvalStatus === "REJECTED" || row.decisionLocked ? "bg-red-50" : undefined
					}
					loading={false}
					maxHeight="70vh"
					ariaLabel="All bill details"
					emptyTitle="No bills"
					emptyDescription="This claim has no bills."
				/>
			</div>
		</Modal>
	);
};

export default AllBillColumnsModal;
