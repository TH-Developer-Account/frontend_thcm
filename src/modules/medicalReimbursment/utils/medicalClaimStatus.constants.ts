import type { MedicalClaimStatus } from "../types/medicalClaimListing.types";

export const MEDICAL_CLAIM_STATUS_LABELS: Record<MedicalClaimStatus, string> = {
	AWAITING_EX_EMPLOYEE: "Awaiting employee",
	IN_PROGRESS: "Pending with approver",
	// The Approver approved; the claim is now with TCS.
	RECOMMENDED_FOR_PAYMENT: "Recommended for payment",
	CLARIFICATION_REQUESTED: "Clarification requested",
	// TCS approved (final stage).
	APPROVED: "Approved for payment",
	REJECTED: "Rejected",
	CLOSED: "Closed",
	EXPIRED: "Expired",
};

/** With an approver (Approver or TCS): line review, SLA and reminders apply. */
export const IN_REVIEW_STATUSES = new Set<string>([
	"IN_PROGRESS",
	"RECOMMENDED_FOR_PAYMENT",
]);

/** Decided: approved amounts are final. */
export const SETTLED_STATUSES = new Set<string>(["APPROVED", "CLOSED"]);

export const normalizeStatus = (status?: string | null): string =>
	String(status ?? "")
		.trim()
		.toUpperCase();

export const getStatusLabel = (status?: string | null): string => {
	const normalized = normalizeStatus(status) as MedicalClaimStatus;
	return MEDICAL_CLAIM_STATUS_LABELS[normalized] ?? (status || "--");
};

/** Token form is editable until the claim is submitted. */
export const PUBLIC_EDITABLE_STATUSES = new Set<string>(["AWAITING_EX_EMPLOYEE"]);

/** Guest portal can edit only after an approver sends it back (backend rule). */
export const GUEST_EDITABLE_STATUSES = new Set<string>(["CLARIFICATION_REQUESTED"]);
