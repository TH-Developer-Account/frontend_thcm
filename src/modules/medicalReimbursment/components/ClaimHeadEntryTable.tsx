import { Alert } from "../../../components/common/Alert";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import {
	Check,
	CheckCheck,
	Eye,
	Table2,
	Pencil,
	Plus,
	RotateCcw,
	Save,
	Trash2,
	Undo2,
	X,
} from "lucide-react";

import Button from "../../../components/common/Button";
import FormInput from "../../../components/forms/FormInput";
import SelectInput from "../../../components/forms/SelectInput";

import SimpleViewTable, {
	type SimpleTableColumn,
	type SimpleTableWidthUnits,
} from "../../../components/ui/tables/SimpleViewTable";

import {
	HOSPITALISATION_CLAIM_HEAD,
	OPHTHALMIC_CLAIM_HEAD,
	PATIENT_OPTIONS,
	getClaimHeadLabel,
} from "../utils/claimHead.constants";

import type {
	ClaimHead,
	ClaimHeadRow,
} from "../types/reimbursementClaim.types";

import DatePickerInput from "../../../components/common/DatePickerInput";
import AllBillColumnsModal from "./AllBillColumnsModal";
import BillDetailsModal, { BillDecisionBadge } from "./BillDetailsModal";
import { FileUploadField } from "../../../components/ui/FileUpload/FileUploadField";
import { formatDate } from "../../../utils/format";
import { formatYmdShort } from "../utils/claimReview.constants";
import {
	resolveApprovedAmount,
	sanitizeAmountInput,
	sanitizeBillNumberInput,
	toDatePickerValue,
	toDateString,
	useReimbursementClaimFormContext,
} from "../hooks/useReimbursementClaimForm";

const formatCurrency = (amount: number) =>
	`₹ ${amount.toLocaleString("en-IN", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	})}`;

const sumAmounts = (
	rows: ClaimHeadRow[],
	accessor: (row: ClaimHeadRow) => string | number | null | undefined,
) => rows.reduce((total, row) => total + Number(accessor(row) || 0), 0);

type TableColumnDefinition<T> = {
	id?: string;
	accessorKey?: string;
	header: ReactNode;
	widthUnits?: SimpleTableWidthUnits;
	minWidth?: number;
	enableSorting?: boolean;
	cell: (context: { row: { original: T; index: number } }) => ReactNode;
};

export const ClaimHeadEntryTable = () => {
	const {
		claimRows: items,
		savedClaims,
		claimHeadOptions,
		allowsHospitalisation: isEgGrade,
		isLoading: loading,
		editingClaimId: editingId,
		savingClaimId: savingId,
		deletingClaimId: deletingId,
		approvingClaimId: approvingId,
		isReadOnly: isViewMode,
		canReviewLineItems: canApproveLineItems,
		canEditClaimForm: canEditClaimRows,
		hideReviewColumns: hideReviewColumnsProp,
		claimErrors: errors,
		handleClaimChange: onChange,
		handleSaveClaim: onSaveRow,
		handleEditClaim: onEditRow,
		handleCancelClaimEdit: onCancelEdit,
		handleDeleteClaim: onDeleteRow,
		handleApproveLineItem,
		handleRejectLineItem,
		handleResetLineItem,
		handleApproveAllRemaining,
		decisionSummary,
		hasDecisionAction,
		billDateWindow,
		isClaimant,
		eligibility,
		hospitalisation,
		resolvedEligibleAmount,
		patientOptions,
		getBillLimitProblem,
	} = useReimbursementClaimFormContext();

	// The claimant (public / guest) never sees approver tools: no approved
	// amount, no Approve checkbox, and remarks are read-only text (no input).
	// canEditClaimRows covers a claimant editing the claim.
	const claimantView = isClaimant || canEditClaimRows;


	// Claimant filling a fresh claim: nothing to show in the review columns.
	const hideReviewColumns = hideReviewColumnsProp;

	// Bill dialogs: one bill's details (also opened by Reject, to pick a
	// reason) and the full table with every column.
	const [openBillId, setOpenBillId] = useState<string | null>(null);
	const [focusReason, setFocusReason] = useState(false);
	const [showAllColumns, setShowAllColumns] = useState(false);
	const openBill = useCallback((billId: string, reason = false) => {
		setShowAllColumns(false);
		setFocusReason(reason);
		setOpenBillId(billId);
	}, []);

	// Approved Amount + Decision are approver tools. A claimant editing the
	// claim (resubmit after clarification) only READS the approver's remarks;
	// a claimant viewing a decided claim sees every column read-only, so the
	// rejected lines stand out.
	const showApproverColumns =
		!hideReviewColumns && (!claimantView || !canEditClaimRows);

	// Bills that push the claim over the available limit (claimant view).
	// Bills are counted in the order they were added; the overshoot of each
	// bill is capped at its own amount.
	const overLimitByRowId = useMemo(() => {
		const result: Record<string, number> = {};
		if (!claimantView) return result;
		let standardRunning = 0;
		let hospitalisationRunning = 0;
		savedClaims.forEach((row) => {
			const amount = Number(row.amount) || 0;
			const isHospitalisation = row.claimHead === HOSPITALISATION_CLAIM_HEAD;
			const limit = isHospitalisation
				? hospitalisation?.remaining
				: resolvedEligibleAmount === null
					? undefined
					: eligibility.remaining;
			if (limit === undefined || limit === null) return;
			const running = isHospitalisation
				? (hospitalisationRunning += amount)
				: (standardRunning += amount);
			const over = Math.round((running - limit) * 100) / 100;
			if (over > 0) result[row.id] = Math.min(over, amount);
		});
		return result;
	}, [
		claimantView,
		eligibility.remaining,
		hospitalisation?.remaining,
		resolvedEligibleAmount,
		savedClaims,
	]);

	// Compact table: only the columns needed to scan and decide. Every field
	// of a bill (description, attachment, remarks, earlier review…) is in the
	// "Details" dialog, and "View all columns" shows the full wide table.
	const columns = useMemo<TableColumnDefinition<ClaimHeadRow>[]>(() => {
		const tableColumns: TableColumnDefinition<ClaimHeadRow>[] = [
			{
				id: "serialNumber",
				header: "S.No",
				minWidth: 48,
				enableSorting: false,
				cell: ({ row }) => row.index + 1,
			},
			{
				accessorKey: "claimHead",
				widthUnits: 3,
				minWidth: 180,
				header: "Bill",
				cell: ({ row }) => {
					const claim = row.original;
					const label = getClaimHeadLabel(claim.claimHead);
					const patient =
						isEgGrade && claim.claimHead === OPHTHALMIC_CLAIM_HEAD
							? PATIENT_OPTIONS.find((option) => option.value === claim.patient)?.label
							: null;
					const secondary = [
						claim.billNumber ? `No. ${claim.billNumber}` : null,
						patient ? `For ${patient}` : null,
						claim.billName || null,
					]
						.filter(Boolean)
						.join(" · ");
					return (
						<span className="flex min-w-0 flex-col">
							<span className="truncate font-medium" title={label}>
								{label}
							</span>
							{secondary ? (
								<span className="truncate text-xs text-muted" title={secondary}>
									{secondary}
								</span>
							) : null}
						</span>
					);
				},
			},
			{
				accessorKey: "billDate",
				header: "Bill Date",
				minWidth: 100,
				cell: ({ row }) => (
					<span className="whitespace-nowrap">{formatDate(row.original.billDate)}</span>
				),
			},
			{
				accessorKey: "amount",
				header: "Claimed",
				minWidth: 110,
				cell: ({ row }) => {
					const amount = Number(row.original.amount || 0);
					const over = overLimitByRowId[row.original.id];
					return (
						<span className="block">
							<span
								className={`whitespace-nowrap font-medium ${over ? "text-red-700" : ""}`}
							>
								₹ {amount.toLocaleString("en-IN")}
							</span>
							{over ? (
								<span role="alert" className="mt-0.5 block text-xs font-medium text-red-700">
									₹ {over.toLocaleString("en-IN")} over your limit
								</span>
							) : null}
						</span>
					);
				},
			},
		];

		if (showApproverColumns) {
			tableColumns.push({
				id: "approvedClaimAmount",
				header: "Approved",
				minWidth: 110,
				enableSorting: false,
				cell: ({ row }) => {
					const claim = row.original;
					const status = claim.approvalStatus ?? "PENDING";
					return (
						<span className="whitespace-nowrap font-medium">
							{claim.decisionLocked || status === "REJECTED"
								? "₹ 0"
								: status === "APPROVED"
									? `₹ ${Number(resolveApprovedAmount(claim) || 0).toLocaleString("en-IN")}`
									: "--"}
						</span>
					);
				},
			});
		}

		if (!hideReviewColumns) {
			tableColumns.push({
				id: "status",
				header: "Status",
				widthUnits: 2,
				minWidth: 160,
				enableSorting: false,
				cell: ({ row }) => {
					const claim = row.original;
					const remark = claim.remarks?.trim();
					const reviewError = errors[`review-${claim.id}`] ?? errors[`remarks-${claim.id}`];
					return (
						<span className="flex min-w-0 flex-col items-start gap-1">
							{showApproverColumns ? <BillDecisionBadge row={claim} /> : null}
							{remark ? (
								<span className="max-w-full truncate text-xs text-iron" title={remark}>
									{remark}
								</span>
							) : null}
							{reviewError ? (
								<span role="alert" className="text-xs font-medium text-red-700">
									{reviewError}
								</span>
							) : null}
						</span>
					);
				},
			});
		}

		tableColumns.push({
			id: "actions",
			header: <span className="sr-only">Actions</span>,
			minWidth: canApproveLineItems && !claimantView ? 150 : canEditClaimRows && !isViewMode ? 120 : 56,
			enableSorting: false,
			cell: ({ row }) => {
				const claim = row.original;
				const status = claim.approvalStatus ?? "PENDING";
				const canDecide = canApproveLineItems && !claimantView && !claim.decisionLocked;
				return (
					<div className="flex items-center justify-end gap-1">
						{canDecide && status === "PENDING" ? (
							<>
								<Button
									type="button"
									Icon={Check}
									appearance="icon"
									variant="success-soft"
									size="sm"
									disabled={loading || approvingId === claim.id}
									onClick={() => void handleApproveLineItem(claim)}
									aria-label={`Approve bill ${row.index + 1}`}
									title="Approve (full amount — use Details to change it)"
								/>
								<Button
									type="button"
									Icon={X}
									appearance="icon"
									variant="danger-soft"
									size="sm"
									disabled={loading}
									onClick={() => {
										handleRejectLineItem(claim);
										openBill(claim.id, true);
									}}
									aria-label={`Reject bill ${row.index + 1}`}
									title="Reject (pick a reason)"
								/>
							</>
						) : null}
						{canDecide && status !== "PENDING" ? (
							<Button
								type="button"
								Icon={Undo2}
								appearance="icon"
								variant="outline"
								size="sm"
								disabled={loading}
								onClick={() => handleResetLineItem(claim.id)}
								aria-label={`Undo the decision on bill ${row.index + 1}`}
								title="Undo decision"
							/>
						) : null}
						<Button
							type="button"
							Icon={Eye}
							appearance="icon"
							variant="outline"
							size="sm"
							onClick={() => openBill(claim.id)}
							aria-label={`Details of bill ${row.index + 1}`}
							title="Details"
						/>
						{canEditClaimRows && !isViewMode ? (
							<>
								<Button
									type="button"
									Icon={Pencil}
									appearance="icon"
									variant="outline"
									size="sm"
									disabled={loading}
									onClick={() => onEditRow(claim)}
									aria-label="Edit Claim"
								/>
								<Button
									type="button"
									Icon={Trash2}
									appearance="icon"
									variant="outline"
									size="sm"
									disabled={deletingId === claim.id || loading}
									onClick={() => onDeleteRow(claim.id)}
									aria-label="Delete Claim"
								/>
							</>
						) : null}
					</div>
				);
			},
		});

		return tableColumns;
	}, [
		showApproverColumns,
		overLimitByRowId,
		approvingId,
		canApproveLineItems,
		claimantView,
		canEditClaimRows,
		deletingId,
		errors,
		hideReviewColumns,
		isViewMode,
		isEgGrade,
		loading,
		onDeleteRow,
		onEditRow,
		handleApproveLineItem,
		handleRejectLineItem,
		handleResetLineItem,
		openBill,
	]);

	const simpleColumns = useMemo<SimpleTableColumn<ClaimHeadRow>[]>(
		() =>
			columns.map((column, columnIndex) => ({
				key: column.id ?? column.accessorKey ?? `column-${columnIndex}`,
				header: column.header,
				widthUnits: column.widthUnits,
				minWidth: column.minWidth,
				render: (item, index) =>
					column.cell({ row: { original: item, index } }),
				footer:
					column.accessorKey === "claimHead"
						? "Total"
						: column.accessorKey === "amount"
							? (rows) => formatCurrency(sumAmounts(rows, (row) => row.amount))
							: column.id === "approvedClaimAmount"
								? (rows) =>
											formatCurrency(
												sumAmounts(
													rows.filter(
														(row) =>
															row.approvalStatus === "APPROVED" && !row.decisionLocked,
													),
													(row) => resolveApprovedAmount(row),
												),
											)
								: undefined,
			})),
		[columns],
	);

	// First bill that would breach a limit, shown in the banner above the entries.
	const billLimitWarning =
		canEditClaimRows && !isViewMode
			? (items.map((item) => getBillLimitProblem(item)).find(Boolean) ?? null)
			: null;

	const showReviewToolbar = canApproveLineItems && !claimantView && hasDecisionAction;

	return (
		<div className="flex flex-col gap-4">
			{canEditClaimRows && !isViewMode ? (
				<p className="text-xs text-muted">
					Only bills dated from {formatYmdShort(billDateWindow.min)} to{" "}
					{formatYmdShort(billDateWindow.max)} (the last 3 months) are accepted.
					Future-dated bills are not allowed.
				</p>
			) : null}

			{showReviewToolbar ? (
				<div className="flex flex-col gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 lg:flex-row lg:items-center lg:justify-between">
					<p className="text-sm text-iron" role="status">
						Approve or reject each bill (Details shows everything about a bill). Your
						choices stay on this screen until you decide the whole claim.{" "}
						<span className="font-semibold text-iron-dark">
							{decisionSummary.approved} approved · {decisionSummary.rejected} rejected ·{" "}
							{decisionSummary.pending} to decide
							{decisionSummary.locked ? ` · ${decisionSummary.locked} rejected earlier` : ""}
						</span>
					</p>
					<div className="flex shrink-0 flex-wrap gap-2">
						<Button
							type="button"
							text="View all columns"
							Icon={Table2}
							size="sm"
							appearance="standard"
							variant="outline"
							disabled={savedClaims.length === 0}
							onClick={() => setShowAllColumns(true)}
						/>
						<Button
							type="button"
							text="Approve all remaining"
							Icon={CheckCheck}
							size="sm"
							appearance="standard"
							variant="outline"
							disabled={loading || decisionSummary.pending === 0}
							onClick={handleApproveAllRemaining}
						/>
					</div>
				</div>
			) : savedClaims.length ? (
				<div className="flex justify-end">
					<Button
						type="button"
						text="View all columns"
						Icon={Table2}
						size="sm"
						appearance="standard"
						variant="outline"
						onClick={() => setShowAllColumns(true)}
					/>
				</div>
			) : null}

			{billLimitWarning ? (
				<Alert
					type="banner"
					variant="error"
					title="This bill can't be added"
					description={billLimitWarning}
				/>
			) : null}

			{errors.form ? (
				<Alert type="banner" variant="error" title={errors.form} />
			) : null}

			{canEditClaimRows && !isViewMode
				? items.map((item) => {
						const isSaving = savingId === item.id;
						const isEditing = editingId === item.id;
						const showSpectacles =
							isEgGrade && item.claimHead === OPHTHALMIC_CLAIM_HEAD;
						// Why this bill can't be added (it would pass a limit or a
						// sub-limit). Shown in the banner above the entries and blocks the Add button.
						const limitProblem = getBillLimitProblem(item);

						// Six columns on wide screens. Each field sits in its own
						// min-w-0 cell so labels and inputs can't run into each other.
						return (
							<div
								key={item.id}
								className="grid grid-cols-1 items-end gap-3 bg-page p-4 sm:grid-cols-2 xl:grid-cols-6"
							>
								<div className="min-w-0 sm:col-span-2 xl:col-span-2">
									<SelectInput
										placeholder="Claim Head"
										label="Claim Head"
										options={claimHeadOptions}
										value={
											claimHeadOptions.find(
												(option) => option.value === item.claimHead,
											) ?? null
										}
										onChange={(option) =>
											onChange(
												item.id,
												"claimHead",
												(option?.value as ClaimHead) ?? "",
											)
										}
										error={errors[`claimHead-${item.id}`]}
									/>
								</div>

								{showSpectacles ? (
									<div className="min-w-0">
										<SelectInput
											placeholder="Self or Spouse"
											label="Spectacles for"
											options={patientOptions}
											value={
												PATIENT_OPTIONS.find(
													(option) => option.value === item.patient,
												) ?? null
											}
											onChange={(option) =>
												onChange(item.id, "patient", option?.value ?? "")
											}
											error={errors[`patient-${item.id}`]}
										/>
									</div>
								) : null}

								<div className="min-w-0">
									<FormInput
										value={item.billNumber}
										label="Bill Number"
										placeholder="e.g. MI-5532"
										maxLength={50}
										onChange={(event) =>
											onChange(
												item.id,
												"billNumber",
												sanitizeBillNumberInput(event.target.value),
											)
										}
										error={errors[`billNumber-${item.id}`]}
									/>
								</div>

								<div
									className={`min-w-0 ${showSpectacles ? "" : "xl:col-span-2"}`}
								>
									<FormInput
										value={item.billName}
										placeholder="Bill Description"
										label="Bill Description"
										maxLength={150}
										onChange={(event) =>
											onChange(item.id, "billName", event.target.value)
										}
										error={errors[`billName-${item.id}`]}
									/>
								</div>

								<div className="min-w-0">
									<DatePickerInput
										label="Date"
										mode="single"
										value={toDatePickerValue(item.billDate)}
										onChange={(nextValue) => {
											if (nextValue instanceof Date) {
												onChange(item.id, "billDate", toDateString(nextValue));
											}
										}}
										error={errors[`billDate-${item.id}`]}
										placeholder="Bill Date"
										// Only bills from the last 3 months, never the future.
										fromDate={toDatePickerValue(billDateWindow.min)}
										toDate={toDatePickerValue(billDateWindow.max) ?? new Date()}
									/>
								</div>

								<div className="min-w-0">
									<FormInput
										value={item.amount}
										label="Amount"
										inputMode="decimal"
										placeholder="0.00"
										onChange={(event) =>
											onChange(
												item.id,
												"amount",
												sanitizeAmountInput(event.target.value),
											)
										}
										error={errors[`amount-${item.id}`]}
									/>
								</div>

								<div className="min-w-0 sm:col-span-2 xl:col-span-4">
									<FileUploadField
										label=""
										kind="mediclaimDocument"
										value={item.attachment ?? null}
										onChange={(nextValue) =>
											onChange(item.id, "attachment", nextValue)
										}
										error={errors[`file-${item.id}`]}
										disabled={isSaving}
										inputName={`attachment-${item.id}`}
										showActions
										previewVariant="chip"
									/>
								</div>

								<div className="flex items-center justify-start gap-1.5 pb-0.5 sm:col-span-2 xl:col-span-1">
									<Button
										type="button"
										Icon={isEditing ? Save : Plus}
										appearance="icon"
										variant="outline"
										size="sm"
										disabled={isSaving || loading || Boolean(limitProblem)}
										onClick={() => onSaveRow(item)}
										aria-label={isEditing ? "Update Claim" : "Add Claim"}
										title={
											limitProblem ?? (isEditing ? "Update bill" : "Add bill")
										}
									/>
									<Button
										type="button"
										Icon={RotateCcw}
										appearance="icon"
										variant="outline"
										size="sm"
										disabled={isSaving}
										onClick={onCancelEdit}
										aria-label="Reset"
										title={isEditing ? "Cancel editing" : "Clear row"}
									/>
								</div>
							</div>
						);
					})
				: null}

			<section
				className="min-w-0"
				aria-label="Saved Claim Heads"
				aria-busy={loading}
			>
				<div className="min-w-0">
					<SimpleViewTable<ClaimHeadRow>
						data={savedClaims}
						columns={simpleColumns}
						getRowId={(claim) => claim.id}
						// Rejected lines are highlighted for everyone.
						rowClassName={(claim) =>
							claim.approvalStatus === "REJECTED"
								? "medical-claim-row-rejected bg-red-50"
								: claim.approvalStatus === "APPROVED" && showApproverColumns
									? "medical-claim-row-approved"
									: undefined
						}
						loading={false}
						maxHeight="500px"
						ariaLabel="Saved Claim Heads"
						emptyTitle="No claim heads added"
						emptyDescription={
							isViewMode
								? "No claim heads are available for this claim."
								: "Add a claim head using the form above."
						}
					/>
				</div>
			</section>

			<BillDetailsModal
				billId={openBillId}
				focusReason={focusReason}
				onClose={() => setOpenBillId(null)}
				onNavigate={(billId) => openBill(billId)}
			/>
			<AllBillColumnsModal
				open={showAllColumns}
				onClose={() => setShowAllColumns(false)}
				onOpenBill={(billId) => openBill(billId)}
			/>
		</div>
	);
};

export default ClaimHeadEntryTable;
