// components/BillDetailsModal.tsx
// Every field of one bill line, opened from the compact Claim Heads table
// ("Details", or "Reject" which needs a reason). Reviewers can set the
// approved amount, the remark and the decision here; Previous / Next walk
// through the bills without closing the dialog. Nothing is sent from here:
// decisions stay on screen until the claim-level action, as in the table.

import type { ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Lock, Undo2, X } from "lucide-react";

import { Alert } from "../../../components/common/Alert";
import { Badge } from "../../../components/common/Badge";
import Button from "../../../components/common/Button";
import { Modal } from "../../../components/common/Modal";
import FormInput from "../../../components/forms/FormInput";
import SelectInput from "../../../components/forms/SelectInput";
import { FileUploadField } from "../../../components/ui/FileUpload/FileUploadField";
import { formatDate } from "../../../utils/format";
import {
	OPHTHALMIC_CLAIM_HEAD,
	PATIENT_OPTIONS,
	getClaimHeadLabel,
} from "../utils/claimHead.constants";
import { OTHER_REMARK_CODE, REMARK_OPTIONS } from "../utils/claimReview.constants";
import {
	resolveApprovedAmount,
	useReimbursementClaimFormContext,
} from "../hooks/useReimbursementClaimForm";
import type { ClaimHeadRow } from "../types/reimbursementClaim.types";

const inr = (value: number) => `₹ ${value.toLocaleString("en-IN")}`;

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
	<div className="min-w-0">
		<dt className="text-xs text-muted">{label}</dt>
		<dd className="mt-0.5 break-words text-sm text-iron-dark">{children}</dd>
	</div>
);

export const BillDecisionBadge = ({ row }: { row: ClaimHeadRow }) => {
	if (row.decisionLocked) {
		return <Badge variant="danger" text="Rejected earlier" icon={Lock} size="sm" />;
	}
	const status = row.approvalStatus ?? "PENDING";
	return status === "APPROVED" ? (
		<Badge variant="success" text="Approved" withIcon size="sm" />
	) : status === "REJECTED" ? (
		<Badge variant="danger" text="Rejected" withIcon size="sm" />
	) : (
		<Badge variant="pending" text="To decide" size="sm" />
	);
};

type BillDetailsModalProps = {
	/** The bill to show (null = closed). */
	billId: string | null;
	onClose: () => void;
	onNavigate: (billId: string) => void;
	/** Opened from "Reject": prompt for the reason. */
	focusReason?: boolean;
};

export const BillDetailsModal = ({
	billId,
	onClose,
	onNavigate,
	focusReason = false,
}: BillDetailsModalProps) => {
	const {
		savedClaims,
		isLoading: loading,
		approvingClaimId,
		canReviewLineItems,
		isClaimant,
		canEditClaimForm,
		hideReviewColumns,
		allowsHospitalisation: isEgGrade,
		claimErrors: errors,
		handleApprovedAmountChange,
		handleApproveLineItem,
		handleRejectLineItem,
		handleResetLineItem,
		handleRemarkCodeChange,
		handleRemarksChange,
		handleRemarksBlur,
	} = useReimbursementClaimFormContext();

	const index = billId ? savedClaims.findIndex((row) => row.id === billId) : -1;
	const row = index >= 0 ? savedClaims[index] : null;
	if (!row) return null;

	const claimantView = isClaimant || canEditClaimForm;
	const isReviewer = canReviewLineItems && !claimantView && !row.decisionLocked;
	const status = row.approvalStatus ?? "PENDING";
	const isPending = status === "PENDING";
	const claimed = Number(row.amount || 0);
	const selectedRemark =
		REMARK_OPTIONS.find((option) => option.value === row.remarkCode) ?? null;
	const needsReasonText = row.remarkCode === OTHER_REMARK_CODE;
	const missingRejectReason =
		isReviewer && status === "REJECTED" && !row.remarkCode && !row.remarks?.trim();
	const previous = index > 0 ? savedClaims[index - 1] : null;
	const next = index < savedClaims.length - 1 ? savedClaims[index + 1] : null;
	const patientLabel =
		isEgGrade && row.claimHead === OPHTHALMIC_CLAIM_HEAD
			? (PATIENT_OPTIONS.find((option) => option.value === row.patient)?.label ?? "--")
			: null;

	return (
		<Modal
			open
			size="lg"
			title={`Bill ${index + 1} of ${savedClaims.length}`}
			description={getClaimHeadLabel(row.claimHead)}
			onClose={onClose}
			ariaLabel={`Details of bill ${index + 1}`}
			footer_actions={
				<div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex gap-2">
						<Button
							type="button"
							text="Previous"
							Icon={ChevronLeft}
							size="sm"
							appearance="standard"
							variant="outline"
							disabled={!previous}
							onClick={() => previous && onNavigate(previous.id)}
						/>
						<Button
							type="button"
							text="Next"
							Icon={ChevronRight}
							size="sm"
							appearance="standard"
							variant="outline"
							disabled={!next}
							onClick={() => next && onNavigate(next.id)}
						/>
					</div>
					{isReviewer ? (
						<div className="flex gap-2">
							{isPending ? (
								<>
									<Button
										type="button"
										text="Reject"
										Icon={X}
										size="sm"
										appearance="standard"
										variant="danger-soft"
										disabled={loading}
										onClick={() => handleRejectLineItem(row)}
									/>
									<Button
										type="button"
										text={next ? "Approve & next" : "Approve"}
										Icon={Check}
										size="sm"
										appearance="standard"
										variant="success-soft"
										disabled={loading || approvingClaimId === row.id}
										onClick={async () => {
											await handleApproveLineItem(row);
											if (next) onNavigate(next.id);
										}}
									/>
								</>
							) : (
								<Button
									type="button"
									text="Undo decision"
									Icon={Undo2}
									size="sm"
									appearance="standard"
									variant="outline"
									disabled={loading}
									onClick={() => handleResetLineItem(row.id)}
								/>
							)}
						</div>
					) : (
						<Button
							type="button"
							text="Close"
							size="sm"
							appearance="standard"
							variant="outline"
							onClick={onClose}
						/>
					)}
				</div>
			}
		>
			<div className="flex flex-col gap-4 p-4">
				{missingRejectReason || (focusReason && isReviewer && status === "REJECTED" && !row.remarkCode) ? (
					<Alert
						type="banner"
						variant="warning"
						title="Pick a reason for rejecting this bill"
						description="The retiree sees this reason. Use “Other” to type your own."
					/>
				) : null}

				<dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					<Field label="Claim head">{getClaimHeadLabel(row.claimHead)}</Field>
					{patientLabel ? <Field label="Spectacles for">{patientLabel}</Field> : null}
					<Field label="Bill number">{row.billNumber || "--"}</Field>
					<Field label="Bill date">{formatDate(row.billDate)}</Field>
					<div className="sm:col-span-2 lg:col-span-3">
						<Field label="Description">{row.billName || "--"}</Field>
					</div>
					<Field label="Claimed amount">
						<span className="font-semibold">{inr(claimed)}</span>
					</Field>
					{!hideReviewColumns ? (
						<>
							<Field label="Approved amount">
								{isReviewer && isPending ? (
									<FormInput
										value={row.approvedClaimAmount || row.amount}
										inputMode="decimal"
										disabled={loading || approvingClaimId === row.id}
										onChange={(event) =>
											handleApprovedAmountChange(row.id, event.target.value)
										}
										error={errors[`approvedClaimAmount-${row.id}`]}
										helperText="Lower it to approve part of the bill (add a remark)."
										aria-label="Approved amount"
									/>
								) : status === "APPROVED" ? (
									<span className="font-semibold">
										{inr(Number(resolveApprovedAmount(row) || 0))}
									</span>
								) : status === "REJECTED" || row.decisionLocked ? (
									inr(0)
								) : (
									"--"
								)}
							</Field>
							<Field label="Decision">
								<BillDecisionBadge row={row} />
							</Field>
						</>
					) : null}
				</dl>

				<div>
					<p className="mb-1 text-xs text-muted">Attachment</p>
					{row.attachment ? (
						<FileUploadField
							label=""
							kind="mediclaimDocument"
							value={row.attachment}
							onChange={() => undefined}
							readonly
							showActions
							previewVariant="line"
							inputName={`bill-details-attachment-${row.id}`}
						/>
					) : (
						<p className="text-sm text-iron">No file attached.</p>
					)}
				</div>

				{!hideReviewColumns ? (
					<div className="flex flex-col gap-2">
						<p className="text-xs text-muted">Remarks</p>
						{isReviewer ? (
							<div
								className="grid grid-cols-1 gap-2 sm:grid-cols-2"
								onBlur={() => handleRemarksBlur(row.id)}
							>
								<SelectInput
									placeholder={status === "REJECTED" ? "Reason (required)" : "Reason (optional)"}
									aria-label="Remark reason"
									options={[...REMARK_OPTIONS]}
									value={selectedRemark}
									isClearable
									isDisabled={loading}
									menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
									onChange={(option) => handleRemarkCodeChange(row.id, option?.value ?? null)}
								/>
								<FormInput
									placeholder={needsReasonText ? "Describe the reason" : "Note (optional)"}
									value={row.remarks ?? ""}
									disabled={loading}
									maxLength={500}
									onChange={(event) => handleRemarksChange(row.id, event.target.value)}
									error={errors[`remarks-${row.id}`]}
									aria-label="Remark note"
								/>
							</div>
						) : (
							<p className="text-sm text-iron-dark">{row.remarks?.trim() || "--"}</p>
						)}
						{errors[`review-${row.id}`] ? (
							<p role="alert" className="text-xs font-medium text-red-700">
								{errors[`review-${row.id}`]}
							</p>
						) : null}
						{row.previousReview ? (
							<p className={`text-xs ${row.decisionLocked ? "text-red-700" : "text-muted"}`}>
								{row.decisionLocked ? "" : "Earlier: "}
								{row.previousReview}
							</p>
						) : null}
					</div>
				) : null}
			</div>
		</Modal>
	);
};

export default BillDetailsModal;
