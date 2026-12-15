import { Alert } from "../../../components/common/Alert";
import { useMemo, type ReactNode } from "react";
import { Pencil, Plus, RotateCcw, Save, Trash2 } from "lucide-react";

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
import { FileUploadField } from "../../../components/ui/FileUpload/FileUploadField";
import { formatDate } from "../../../utils/format";
import Checkbox from "../../../components/forms/Checkbox";
import {
	resolveApprovedAmount,
	sanitizeAmountInput,
	sanitizeBillNumberInput,
	toDatePickerValue,
	toDateString,
	useReimbursementClaimFormContext,
	type RemarksSaveStatus,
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

/**
 * Wraps a review cell (Approved Amount / Approved / Remarks) so it is
 * visibly disabled and can't be clicked or focused.
 */
const ReviewCell = ({
	locked,
	className = "",
	children,
}: {
	locked: boolean;
	className?: string;
	children: ReactNode;
}) => (
	<div
		className={`${className} ${
			locked
				? "pointer-events-none cursor-not-allowed select-none opacity-60"
				: ""
		}`}
		aria-disabled={locked || undefined}
	>
		{children}
	</div>
);

/**
 * Small line under the remarks box that tells the reviewer their text is
 * safe — so nobody has to wonder whether a save button is needed.
 * A failure is shown here (with Retry) instead of as a toast per line.
 */
const RemarksStatusHint = ({
	status,
	onRetry,
}: {
	status: RemarksSaveStatus;
	onRetry: () => void;
}) => {
	const base = "mt-0.5 block text-xs leading-4";

	if (status === "saving" || status === "saved") {
		return (
			<span role="status" className={`${base} text-iron`}>
				{status === "saving" ? "Saving…" : "Saved"}
			</span>
		);
	}
	if (status === "error") {
		return (
			<button
				type="button"
				onClick={onRetry}
				className={`${base} font-medium text-red-700 underline`}
			>
				Couldn't save · Retry
			</button>
		);
	}
	return null;
};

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
		handleApprovedAmountChange: onApprovedAmountChange,
		handleToggleLineItemStatus: onToggleLineItemStatus,
		handleApproveLineItem,
		handleRemarksChange: onRemarksChange,
		handleRemarksBlur: onRemarksBlur,
		handleSaveRemarks,
		remarksStatus,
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

	// Only the current internal approver can review line items; everyone
	// else sees these columns locked.
	const reviewLocked = !canApproveLineItems || claimantView;

	// Claimant filling a fresh claim: nothing to show in the review columns.
	const hideReviewColumns = hideReviewColumnsProp;

	// Approved Amount + Approved checkbox are approver tools. A claimant only
	// needs to READ the approver's remarks (guest resubmit after clarification).
	const showApproverColumns = !hideReviewColumns && !claimantView;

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

	const columns = useMemo<TableColumnDefinition<ClaimHeadRow>[]>(() => {
		const tableColumns: TableColumnDefinition<ClaimHeadRow>[] = [
			{
				id: "serialNumber",
				header: "S.No",
				minWidth: 56,
				enableSorting: false,
				cell: ({ row }) => row.index + 1,
			},
			{
				accessorKey: "claimHead",
				widthUnits: 2,
				minWidth: 130,
				header: "Claim Head",
				cell: ({ row }) => {
					const label = getClaimHeadLabel(row.original.claimHead);
					return (
						<span className="block max-w-52 truncate font-medium" title={label}>
							{label}
						</span>
					);
				},
			},
			// EG only: spectacles are limited per person, so show whose bill it is.
			...(isEgGrade
				? [
						{
							id: "patient",
							header: "Patient",
							minWidth: 90,
							cell: ({ row }: { row: { original: ClaimHeadRow } }) => (
								<span className="whitespace-nowrap">
									{row.original.claimHead === OPHTHALMIC_CLAIM_HEAD
										? (PATIENT_OPTIONS.find(
												(option) => option.value === row.original.patient,
											)?.label ?? "--")
										: "--"}
								</span>
							),
						},
					]
				: []),
			{
				accessorKey: "billNumber",
				header: "Bill No.",
				minWidth: 110,
				cell: ({ row }) => {
					const value = row.original.billNumber || "--";
					return (
						<span className="whitespace-nowrap" title={value}>
							{value}
						</span>
					);
				},
			},
			{
				accessorKey: "billName",
				widthUnits: 2,
				minWidth: 130,
				header: "Bill Description",
				cell: ({ row }) => {
					const value = row.original.billName || "--";
					return (
						<span className="block max-w-56 truncate" title={value}>
							{value}
						</span>
					);
				},
			},
			{
				accessorKey: "billDate",
				header: "Bill Date",
				minWidth: 100,
				cell: ({ row }) => (
					<span className="whitespace-nowrap">
						{formatDate(row.original.billDate)}
					</span>
				),
			},
			{
				accessorKey: "fileName",
				header: "Attachment",
				widthUnits: 2,
				minWidth: 170,
				enableSorting: false,
				cell: ({ row }) => {
					const fileValue = row.original.attachment;
					if (!fileValue) {
						return <span className="text-iron">--</span>;
					}
					return (
						<div className="min-w-0">
							<FileUploadField
								label=""
								kind="mediclaimDocument"
								value={fileValue}
								onChange={() => undefined}
								readonly
								showActions
								previewVariant="line"
								inputName={`bill-attachment-${row.original.id}`}
							/>
						</div>
					);
				},
			},
			{
				accessorKey: "amount",
				header: "Claimed Amount",
				minWidth: 120,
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
								<span
									role="alert"
									className="mt-0.5 block text-xs font-medium text-red-700"
								>
									₹ {over.toLocaleString("en-IN")} over your limit
								</span>
							) : null}
						</span>
					);
				},
			},
		];

		if (!hideReviewColumns) {
			tableColumns.push({
				id: "approvedClaimAmount",
				header: "Approved Amount",
				minWidth: 130,
				enableSorting: false,
				cell: ({ row }) => {
					const claim = row.original;
					const isApproved = claim.approvalStatus === "APPROVED";

					// Read-only viewers only see an amount once a bill is approved.
					if (reviewLocked) {
						return (
							<span className="whitespace-nowrap font-medium">
								{isApproved
									? `₹ ${Number(resolveApprovedAmount(claim) || 0).toLocaleString("en-IN")}`
									: "--"}
							</span>
						);
					}

					return (
						<ReviewCell locked={false} className="min-w-24">
							<FormInput
								// Pre-filled with the claimed amount, so ticking
								// "Approve" without typing approves the full amount.
								value={claim.approvedClaimAmount || claim.amount}
								inputMode="decimal"
								disabled={loading || isApproved || approvingId === claim.id}
								onChange={(event) =>
									onApprovedAmountChange(claim.id, event.target.value)
								}
								error={errors[`approvedClaimAmount-${claim.id}`]}
								aria-label={`Approved amount for bill ${claim.billNumber}`}
							/>
						</ReviewCell>
					);
				},
			});

			tableColumns.push({
				id: "remarks",
				header: "Remarks",
				// Read-only viewers only see short text, so the column doesn't
				// need the extra width the editable input gets.
				widthUnits: reviewLocked ? 1 : 3,
				minWidth: reviewLocked ? 110 : 180,
				enableSorting: false,
				cell: ({ row }) => {
					const claim = row.original;

					if (reviewLocked) {
						const text = claim.remarks?.trim();
						return (
							<span
								className={text ? "text-sm text-iron-dark" : "text-iron"}
								title={text || undefined}
							>
								{text || "--"}
							</span>
						);
					}

					const isApproved = claim.approvalStatus === "APPROVED";
					const isApproving = approvingId === claim.id;
					const hasRemarks = Boolean(claim.remarks?.trim());
					// Remarks stay editable until the bill is approved; a reduced
					// approval needs its remark typed BEFORE ticking Approve.
					// They are NOT disabled while saving, so typing never stalls.
					const disabled = loading || isApproving || isApproved;

					return (
						<ReviewCell locked={false} className="flex min-w-36 items-center">
							{/* React's onBlur bubbles, so this catches the input
							    losing focus without relying on FormInput's props. */}
							<div
								className="min-w-0 flex-1"
								onBlur={() => onRemarksBlur(claim.id)}
							>
								<FormInput
									placeholder="Enter remarks"
									value={claim.remarks ?? ""}
									disabled={disabled}
									maxLength={500}
									onChange={(event) =>
										onRemarksChange(claim.id, event.target.value)
									}
									error={errors[`remarks-${claim.id}`]}
									aria-label={`Remarks for bill ${claim.billNumber}`}
								/>
								<RemarksStatusHint
									status={
										isApproved || !hasRemarks
											? "idle"
											: (remarksStatus[claim.id] ?? "idle")
									}
									onRetry={() => void handleSaveRemarks(claim.id)}
								/>
							</div>
						</ReviewCell>
					);
				},
			});
			tableColumns.push({
				id: "review",
				header: "Approved",
				minWidth: 120,
				enableSorting: false,
				cell: ({ row }) => {
					const claim = row.original;
					const isApproved = claim.approvalStatus === "APPROVED";
					const isApproving = approvingId === claim.id;
					const disabled = reviewLocked || loading || isApproving;

					// The claimant only sees the outcome, never the action.
					const label = isApproved
						? "Approved"
						: reviewLocked
							? "Pending"
							: "Approve";

					return (
						<ReviewCell
							locked={reviewLocked}
							className="flex items-center justify-center gap-1.5 whitespace-nowrap text-center"
						>
							<Checkbox
								name={`bill-approved-${claim.id}`}
								checked={isApproved}
								disabled={disabled}
								onChange={(checked) => {
									if (disabled) return;
									if (checked) {
										void handleApproveLineItem(claim);
										return;
									}
									void onToggleLineItemStatus(claim.id);
								}}
								label={isApproving ? "Saving…" : label}
								size={20}
							/>
						</ReviewCell>
					);
				},
			});
		}

		if (canEditClaimRows && !isViewMode) {
			tableColumns.push({
				id: "actions",
				header: "Actions",
				enableSorting: false,
				cell: ({ row }) => {
					const claim = row.original;
					const isDeleting = deletingId === claim.id;
					return (
						<div className="flex items-center gap-1.5">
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
								disabled={isDeleting || loading}
								onClick={() => onDeleteRow(claim.id)}
								aria-label="Delete Claim"
							/>
						</div>
					);
				},
			});
		}

		return tableColumns.filter(
			(column) =>
				showApproverColumns ||
				(column.id !== "approvedClaimAmount" && column.id !== "review"),
		);
	}, [
		showApproverColumns,
		overLimitByRowId,
		approvingId,
		canEditClaimRows,
		deletingId,
		errors,
		hideReviewColumns,
		isViewMode,
		loading,
		reviewLocked,
		onApprovedAmountChange,
		onDeleteRow,
		onEditRow,
		handleApproveLineItem,
		onToggleLineItemStatus,
		onRemarksChange,
		onRemarksBlur,
		handleSaveRemarks,
		remarksStatus,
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
												rows.filter((row) => row.approvalStatus === "APPROVED"),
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

	return (
		<div className="flex flex-col gap-4">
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
										toDate={new Date()}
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
		</div>
	);
};

export default ClaimHeadEntryTable;
