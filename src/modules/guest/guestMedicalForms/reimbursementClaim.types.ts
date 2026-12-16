/** Mirrors the backend MedicalClaim status values. */
export type ReimbursementClaimStatus =
	| "AWAITING_EX_EMPLOYEE"
	| "IN_PROGRESS"
	| "RECOMMENDED_FOR_PAYMENT"
	| "CLARIFICATION_REQUESTED"
	| "APPROVED"
	| "REJECTED"
	| "CLOSED";

export type ClaimFor = "SELF" | "SPOUSE" | "BOTH";

export type ReimbursementListingTab = "createdByMe";

/**
 * Which claims a guest listing shows:
 * pending = still moving (with the retiree, an approver or TCS);
 * past = decided (approved for payment, rejected, closed).
 */
export type ReimbursementListingView = "all" | "pending" | "past";

export const GUEST_PENDING_STATUSES: readonly string[] = [
	"AWAITING_EX_EMPLOYEE",
	"IN_PROGRESS",
	"RECOMMENDED_FOR_PAYMENT",
	"CLARIFICATION_REQUESTED",
];

export const GUEST_PAST_STATUSES: readonly string[] = ["APPROVED", "REJECTED", "CLOSED"];

export const matchesGuestView = (status: string, view: ReimbursementListingView = "all") =>
	view === "pending"
		? GUEST_PENDING_STATUSES.includes(status)
		: view === "past"
			? GUEST_PAST_STATUSES.includes(status)
			: true;

export type ReimbursementClaimListParams = {
	tab: ReimbursementListingTab;
	view?: ReimbursementListingView;
	search?: string;
	pageIndex: number;
	pageSize: number;
};

export type ReimbursementClaimListItem = {
	id: string;
	claimNumber: string;
	status: ReimbursementClaimStatus | string;
	totalClaimAmount: number;
	createdAt: string;
	updatedAt: string;
	/** First submission (null while the claim is still with the retiree). */
	submittedAt: string | null;
	employeeName: string;
	ticketNumber: string;
	claimFor: ClaimFor;
	totalApprovedAmount: number;
	/** e.g. "2 / 3" bills approved. */
	approvedBillsLabel: string;
	/** Lines rejected on an approved claim (raise them in a fresh claim). */
	rejectedBillCount?: number;
	statusLabel?: string;
	isApproved: boolean;
	/** Latest clarification reason while CLARIFICATION_REQUESTED. */
	remarks: string;
};

export type ReimbursementClaimListResponse = {
	items: ReimbursementClaimListItem[];
	pageIndex: number;
	pageSize: number;
	total: number;
	totalPages: number;
};
