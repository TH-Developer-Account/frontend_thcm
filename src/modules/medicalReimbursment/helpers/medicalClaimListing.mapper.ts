import type {
	BillReviewEntry,
	MedicalClaimDetail,
	MedicalClaimListItem,
	MedicalClaimListingRow,
	PendingOnValue,
} from "../types/medicalClaimListing.types";
import { getStatusLabel } from "../utils/medicalClaimStatus.constants";

import type {
	ClaimHead,
	ClaimHeadRow,
	CoverageType,
	PatientType,
	ReimbursementClaimFormValues,
} from "../types/reimbursementClaim.types";

import {
	createRemoteFileUploadValue,
	getFileNameFromUrl,
	getMimeTypeFromFileName,
} from "../../../components/ui/FileUpload/fileUpload.helpers";
import { formatPendingOn as formatPendingOnLabel } from "../../../utils/statusAlert.helper";
import {
	getAuditMessage,
	type AuditLogEntry,
} from "../../../components/ui/audit";

export const toNumber = (value: number | string | null | undefined): number => {
	if (value === null || value === undefined || value === "") return 0;
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : 0;
};

const toOptionalNumber = (
	value: number | string | null | undefined,
): number | null => {
	if (value === null || value === undefined || value === "") return null;
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : null;
};

/** Money as the form stores it: "" when absent, never "null"/"undefined". */
const toAmountString = (value: number | string | null | undefined): string => {
	const parsed = toOptionalNumber(value);
	return parsed === null ? "" : String(parsed);
};

/** "Pending on Asha, Ravi" / "Pending on Ex-Employee" / "Closed" — shared app wording. */
export const formatPendingOn = (
	value: PendingOnValue | undefined,
	status?: string | null,
): string => formatPendingOnLabel(value ?? null, status);

export const toMedicalClaimListingRow = (
	claim: MedicalClaimListItem,
): MedicalClaimListingRow => ({
	id: claim.id,
	referenceNumber: claim.referenceNumber || "—",
	employeeName: claim.employeeName || "—",
	ticketNumber: claim.ticketNumber?.trim() || "—",
	email: claim.email?.trim() || "—",
	mobile: claim.mobile?.trim() || "—",
	grade: claim.grade?.trim() || "—",
	totalClaimed: toNumber(claim.totalClaimed),
	totalApproved:
		claim.totalApproved === null || claim.totalApproved === undefined
			? null
			: toNumber(claim.totalApproved),
	rejectedBillCount: claim.rejectedBillCount ?? 0,
	status: claim.status || "--",
	statusLabel: getStatusLabel(claim.status),
	pendingOn: formatPendingOn(claim.pendingOn, claim.status),
	currentStage: claim.currentStage ?? null,
	sla: claim.sla ?? null,
	createdAt: claim.created_at,
	lastReminderAt: claim.lastReminderAt ?? null,
	canRemind: Boolean(claim.canRemind),
});

const toDateInputValue = (value?: string | null): string =>
	value ? value.slice(0, 10) : "";

export const toMedicalClaimFormValues = (
	claim: MedicalClaimDetail,
): Partial<ReimbursementClaimFormValues> => ({
	employeeName: claim.employeeName ?? "",
	ticketNumber: claim.ticketNumber ?? "",
	grade: claim.grade ?? "",
	location: claim.location ?? "",
	coverageType: (claim.claimCover ?? "") as CoverageType,
	// HR's list knows the spouse's name: use it until the retiree types one.
	spouseName: claim.spouseName ?? claim.enrollment?.spouseName ?? "",
	medicalAdvanceAmount: toAmountString(claim.medicalAdvanceTaken),
	// companySettledAmount: toAmountString(claim.alreadySettled),
	companySettledAmount: toAmountString(
		claim.liveEligibility?.alreadySettled ?? claim.alreadySettled,
	),
	declarationAccepted: Boolean(claim.declarationAcceptedAt),
	employeeSignature: claim.signatureName ?? "",
	// Empty → the form hook autofills today's date while editable.
	claimDate: toDateInputValue(claim.signatureDate ?? claim.submittedAt),
});

/**
 * Annual cap implied by the server's numbers (eligible = cap - settled), used
 * when the claim's grade isn't in the grade list (e.g. legacy grades).
 */
// deriveAnnualCap — prefer the live cap
export const deriveAnnualCap = (
	claim?: MedicalClaimDetail | null,
): number | null => {
	if (!claim) return null;
	if (claim.liveEligibility) return toNumber(claim.liveEligibility.annualCap);
	const eligible = toOptionalNumber(claim.eligibleAmount);
	if (eligible === null) return null;
	return eligible + toNumber(claim.alreadySettled);
};

// new helper — the two props every page passes to <ReimbursementClaimForm>
export const toEligibilityHoldProps = (claim?: MedicalClaimDetail | null) => ({
	eligibilityPendingAmount: claim?.liveEligibility
		? toNumber(claim.liveEligibility.inProgressAmount)
		: undefined,
	hospitalisationSummary: claim?.liveEligibility?.hospitalisation ?? null,
	subLimits: claim?.liveEligibility?.subLimits ?? null,
});

/**
 * Whether spouse claims are open for this claim: true / false from this
 * year's retiree list, null when the claim has no list entry (older claims,
 * or a new claim whose entry is not known yet). null = do not restrict.
 */
export const toSpouseCovered = (
	claim?: Pick<MedicalClaimDetail, "enrollment"> | null,
): boolean | null =>
	claim?.enrollment ? Boolean(claim.enrollment.spouseCovered) : null;

export const toMedicalClaimLineItems = (
	claim: MedicalClaimDetail,
): ClaimHeadRow[] => {
	const defaultPatient: PatientType =
		claim.claimCover === "SPOUSE" ? "SPOUSE" : "SELF";

	return (claim.bills ?? []).map((bill, index): ClaimHeadRow => {
		const fileName =
			bill.fileName ??
			(bill.s3Key || bill.fileUrl
				? getFileNameFromUrl(bill.s3Key || bill.fileUrl || "")
				: `bill-${index + 1}`);
		const mimeType = bill.mimeType ?? getMimeTypeFromFileName(fileName);

		const attachment = bill.fileUrl
			? createRemoteFileUploadValue({
					id: bill.id,
					url: bill.fileUrl,
					name: fileName,
					type: mimeType,
					size: bill.size != null ? Number(bill.size) : undefined,
					fallbackName: fileName,
				})
			: null;

		const rejected = bill.decision === "REJECTED";
		const approved = Boolean(bill.approved) && !rejected;
		const latestReview = bill.reviews?.length
			? bill.reviews[bill.reviews.length - 1]
			: null;

		return {
			id: bill.id,
			isPersisted: true,
			claimHead: bill.claimHead as ClaimHead,
			billNumber: bill.billNo ?? "",
			billName: bill.billName ?? "",
			patient:
				bill.patient === "SELF" || bill.patient === "SPOUSE"
					? bill.patient
					: defaultPatient,
			billDate: toDateInputValue(bill.billDate),
			amount: toAmountString(bill.amount),
			// Saved backend files are remote: `file` is only for a browser File.
			file: null,
			fileName,
			attachment,
			// Only an APPROVED bill has a meaningful approved amount. For
			// pending bills this stays "" and the review input falls back to
			// the claimed amount — never to 0.
			approvedClaimAmount: approved
				? toAmountString(bill.approvedClaimAmount)
				: "",
			remarks: bill.remarks ?? "",
			remarkCode: bill.remarkCode ?? null,
			approved,
			approvalStatus: rejected ? "REJECTED" : approved ? "APPROVED" : "PENDING",
			serverDecision: rejected ? "REJECTED" : approved ? "APPROVED" : null,
			previousReview: latestReview ? describeReview(latestReview) : null,
			decisionLocked: false,
		};
	});
};

const inrShort = (amount: number) =>
	`₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** "Approver (Asha): approved ₹1,200" / "TCS: rejected — Duplicate bill". */
export const describeReview = (review: BillReviewEntry): string => {
	const who = review.stageName || (review.external ? "TCS" : "Approver");
	const by = review.byName ? `${who} (${review.byName})` : who;
	return review.decision === "REJECTED"
		? `${by}: rejected${review.remarks ? ` — ${review.remarks}` : ""}`
		: `${by}: approved ${inrShort(review.approvedAmount)}${review.remarks ? ` — ${review.remarks}` : ""}`;
};

/**
 * Lines as the CURRENT reviewer starts with them: every open line is
 * undecided for this stage (the earlier stage's decision is shown as a hint,
 * and its approved amount pre-fills the amount box). Lines rejected by an
 * earlier stage stay rejected and locked.
 */
export const toReviewerLineItems = (
	items: ClaimHeadRow[],
	lockedBillIds: readonly string[] = [],
): ClaimHeadRow[] => {
	const locked = new Set(lockedBillIds);
	return items.map((item) =>
		locked.has(item.id)
			? { ...item, approvalStatus: "REJECTED", decisionLocked: true }
			: {
					...item,
					approvalStatus: "PENDING",
					approved: false,
					decisionLocked: false,
					// Prefill with the earlier stage's approved amount, if any.
					approvedClaimAmount:
						item.serverDecision === "APPROVED" ? item.approvedClaimAmount : "",
					// The reviewer writes their own remark; the earlier one is in previousReview.
					remarks: "",
					remarkCode: null,
				},
	);
};

export const getMedicalAuditMessage = (entry: AuditLogEntry): string => {
	return getAuditMessage(entry, {
		entityName: "medical claim",

		actionMessages: {
			MEDICAL_CLAIM_INITIATED: ({ actorName }) =>
				`${actorName} initiated the medical claim.`,
			MEDICAL_CLAIM_LINK_RESENT: ({ actorName }) =>
				`${actorName} re-sent the claim form link.`,
			MEDICAL_CLAIM_SUBMITTED: ({ actorName }) =>
				`${actorName} submitted the medical claim.`,
			MEDICAL_CLAIM_RESUBMITTED: ({ actorName }) =>
				`${actorName} resubmitted the medical claim.`,
			MEDICAL_CLAIM_SENT_FOR_APPROVAL: ({ actorName }) =>
				`${actorName} sent the medical claim for approval.`,
			MEDICAL_CLAIM_LINE_ITEMS_REVIEWED: ({ actorName }) =>
				`${actorName} reviewed bill line items.`,
			MEDICAL_CLAIM_CLOSED: ({ actorName }) =>
				`${actorName} closed the medical claim.`,
			MEDICAL_RETIREE_CONTACT_CHANGED: ({ actorName }) =>
				`${actorName} changed the retiree's email or mobile.`,
			MEDICAL_CLAIM_RECOMMENDED: ({ actorName }) =>
				`${actorName} recommended the claim for payment.`,
			MEDICAL_CLAIM_REMINDER_SENT: ({ actorName }) =>
				`${actorName} sent a reminder to expedite the claim.`,
			MEDICAL_CLAIM_SLA_ESCALATED: () =>
				"The approval was escalated: pending beyond 3 working days.",
			MEDICAL_PROFILE_COMPLETED: ({ actorName }) =>
				`${actorName} completed the retiree profile.`,
			MEDICAL_PROFILE_MOBILE_CHANGED: ({ actorName }) =>
				`${actorName} changed the retiree's mobile number (OTP verified).`,
			MEDICAL_CLAIM_APPROVAL_MAIL_SENT: () =>
				"The approved claim PDF was emailed.",
		},
	});
};
