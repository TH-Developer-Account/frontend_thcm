import type { LiveEligibility } from "./reimbursementClaim.types";

export type MedicalClaimListingTab =
	| "initiation"
	| "claims"
	| "pendingOnMe"
	| "approvedByMe"
	/** Admins only: every claim in the workspace (open, export, expedite). */
	| "allClaims";

/** Statuses the backend can return (see mediclaim.constants.ts). */
export type MedicalClaimStatus =
	| "AWAITING_EX_EMPLOYEE"
	/** Submitted; with the Approver (first stage). */
	| "IN_PROGRESS"
	/** The Approver approved it; with TCS (last stage). */
	| "RECOMMENDED_FOR_PAYMENT"
	| "CLARIFICATION_REQUESTED"
	/** TCS approved it: "Approved for payment". */
	| "APPROVED"
	| "REJECTED"
	| "CLOSED"
	/** Started for a year that ended before the retiree submitted. */
	| "EXPIRED";

/** Listing / export ?status= values: a status, a group, or "OVERDUE" (SLA breached). */
export type MedicalClaimStatusQuery = MedicalClaimStatus | "PENDING" | "OVERDUE";

/** Approval SLA of the claim's current stage (3 working days per stage). */
export interface StageSla {
	startedAt: string;
	dueAt: string;
	slaWorkingDays: number;
	workingDaysElapsed: number;
	workingDaysLeft: number;
	overdue: boolean;
}

/** Accepted bill dates (YYYY-MM-DD, inclusive): the last 3 months. */
export interface BillDateWindow {
	min: string;
	max: string;
}

/** One of the retiree's other claims (shown instead of a balance for MD grade). */
export interface PastClaim {
	id: string;
	referenceNumber: string;
	status: string;
	statusLabel: string;
	submittedAt?: string | null;
	created_at: string;
	totalClaimed: number;
	totalApproved: number | null;
	billCount: number;
	approvedBillCount: number;
	rejectedBillCount: number;
}

/** Where the claim stands in the workflow for the logged-in user. */
export interface ClaimReviewContext {
	stageId: string;
	stageOrder: number;
	stageName: string | null;
	totalStages: number;
	/** Last stage = TCS: approving it means "Approved for payment". */
	isFinalStage: boolean;
	iteration: number;
	canDecide: boolean;
	isExternalApprover: boolean;
	pendingApprovers: Array<{ id: string; name: string }>;
	sla: StageSla | null;
	escalatedTo: string | null;
	/** Lines rejected by an earlier stage: highlighted, not decidable now. */
	lockedBillIds: string[];
	lastReminderAt: string | null;
	/** Deciding as the escalation team, in place of the pending approver(s). */
	actingAsEscalation?: boolean;
}

/** A line rejected on an approved claim: to be raised again in a fresh claim. */
export interface RejectedLine {
	id: string;
	billNo?: string | null;
	claimHead: string;
	amount: number;
	remarks?: string | null;
}

/** Retiree profile (mandatory before the first submission). */
export interface RetireeProfile {
	employeeName: string | null;
	ticketNumber: string | null;
	email: string | null;
	mobile: string | null;
	spouseCovered: boolean;
	spouseName: string | null;
	financialYear: number | null;
	/** Grade from the enrolment list (decides whether the TM age limit applies). */
	grade: string | null;
	/** YYYY-MM-DD, empty until the retiree adds it. */
	dateOfBirth: string;
	alternateMobile: string;
	residentialAddress: string;
	alternateEmail: string;
	spouseMobile: string;
	spouseEmail: string;
	isComplete: boolean;
	completedAt: string | null;
	missing: string[];
	prefilledFromEarlierYear: boolean;
	/** Guest account endpoint only. */
	profileRequired?: boolean;
}

export type RetireeProfileInput = Pick<
	RetireeProfile,
	| "alternateMobile"
	| "residentialAddress"
	| "alternateEmail"
	| "spouseMobile"
	| "spouseEmail"
	| "dateOfBirth"
	| "spouseCovered"
	| "spouseName"
>;

/** One bill line as the reviewer decided it (sent once, with the claim action). */
export interface ClaimDecisionLine {
	billId: string;
	decision: "APPROVED" | "REJECTED" | null;
	approvedClaimAmount?: number | null;
	remarkCode?: string | null;
	remarks?: string | null;
}

export type ClaimDecisionAction = "APPROVE" | "REJECT" | "CLARIFY";

export interface ClaimDecisionPayload {
	action: ClaimDecisionAction;
	reason: string;
	lines: ClaimDecisionLine[];
}

export type ClaimDecisionOutcome =
	| "RECOMMENDED_FOR_PAYMENT"
	| "APPROVED_FOR_PAYMENT"
	| "WAITING_FOR_OTHER_APPROVERS"
	| "REJECTED"
	| "CLARIFICATION_REQUESTED";

export interface ClaimDecisionResult {
	outcome: ClaimDecisionOutcome;
	status: string;
	message: string;
}

import type { ClaimYearEnd } from "./yearEnd.types";
import type { PendingOn } from "../../../utils/statusAlert.helper";

/** Shape returned by resolveMedicalClaimPendingOn (see utils/statusAlert.helper). */
export type PendingOnValue = PendingOn | null;

export interface MedicalClaimListItem {
	id: string;
	referenceNumber: string;
	employeeName: string;
	ticketNumber?: string | null;
	mobile?: string | null;
	email?: string | null;
	grade?: string | null;
	location?: string | null;
	status: string;
	totalClaimed?: number | string | null;
	eligibleAmount?: number | string | null;
	submittedAt?: string | null;
	created_at: string;
	updated_at?: string | null;
	pendingOn?: PendingOnValue;
	/** Display label from the server ("Recommended for payment" …). */
	statusLabel?: string | null;
	/** MD grade: no limit. */
	unlimited?: boolean;
	/** Approved total once decided (rejected lines count 0). */
	totalApproved?: number | null;
	billCount?: number;
	approvedBillCount?: number;
	rejectedBillCount?: number;
	/** Name of the stage the claim is waiting at. */
	currentStage?: string | null;
	/** SLA of that stage (claims with an approver only). */
	sla?: StageSla | null;
	lastReminderAt?: string | null;
	/** The logged-in user may send an expedite reminder (administrators). */
	canRemind?: boolean;
	meta?: Record<string, unknown> | null;
}

export interface MedicalClaimListingRow {
	id: string;
	referenceNumber: string;
	employeeName: string;
	ticketNumber: string;
	email: string;
	mobile: string;
	grade: string;
	totalClaimed: number;
	/** null until decided. */
	totalApproved: number | null;
	rejectedBillCount: number;
	status: string;
	statusLabel: string;
	pendingOn: string;
	currentStage: string | null;
	sla: StageSla | null;
	createdAt: string;
	lastReminderAt: string | null;
	canRemind: boolean;
}

export interface MedicalClaimListingParams {
	tab: MedicalClaimListingTab;
	search?: string;
	status?: MedicalClaimStatusQuery;
	pageIndex: number;
	pageSize: number;
}

export interface MedicalClaimListingApiResponse {
	success: boolean;
	data: MedicalClaimListItem[];
	total: number;
	page_index: number;
	page_size: number;
}

export interface MedicalClaimListingResult {
	rows: MedicalClaimListItem[];
	totalCount: number;
	pageIndex: number;
	pageSize: number;
}

export interface MedicalClaimInitiationPayload {
	employeeName: string;
	email: string;
	mobile: string;
	ticketNumber: string;
}

export interface MedicalClaimBill {
	id: string;
	claimHead: string;
	billNo?: string | null;
	/** SELF | SPOUSE — who the bill is for. */
	patient?: string | null;
	billName?: string | null;
	billDate?: string | null;
	amount?: number | string | null;
	s3Key?: string | null;
	fileName?: string | null;
	fileUrl?: string | null;
	mimeType?: string | null;
	size?: number | string | null;
	approvedClaimAmount?: string | number | null;
	approvalStatus?: "PENDING" | "APPROVED" | "REJECTED";
	approved: boolean;
	remarks?: string | null;
	/** Line-item review (bill.meta on the server). */
	decision?: "APPROVED" | "REJECTED" | null;
	remarkCode?: string | null;
	rejectedAtStage?: number | null;
	reviews?: BillReviewEntry[];
}

/** One recorded decision on a bill line (Approver or TCS). */
export interface BillReviewEntry {
	stageOrder: number;
	stageName: string | null;
	iteration: number;
	decision: "APPROVED" | "REJECTED";
	approvedAmount: number;
	remarkCode: string | null;
	remarks: string | null;
	byId: string;
	byName: string | null;
	external: boolean;
	at: string;
}

export interface MedicalClaimDetail extends MedicalClaimListItem {
	guestId?: string | null;
	initiatedById?: string | null;
	patientName?: string | null;
	claimCover?: "SELF" | "SPOUSE" | "BOTH" | null;
	spouseName?: string | null;
	medicalAdvanceTaken?: number | string | null;
	alreadySettled?: number | string | null;
	declarationAcceptedAt?: string | null;
	signatureName?: string | null;
	signatureDate?: string | null;
	/** Latest clarification reason (only while CLARIFICATION_REQUESTED). */
	correctionReason?: string | null;
	/** THCM only — claimed amounts in this person's other open claims this FY. */
	pendingInOtherClaims?: number | string | null;
	bills: MedicalClaimBill[];

	liveEligibility?: LiveEligibility | null;

	/**
	 * This year's retiree-list entry the claim belongs to. Absent / null for
	 * claims made before the list existed: those keep the old behaviour.
	 */
	enrollment?: MedicalClaimEnrollmentInfo | null;
	/** Year-end reminder info for a claim still waiting for the retiree (public form only). */
	yearEnd?: ClaimYearEnd | null;

	/** Staff view: the current stage, who decides it and its SLA. */
	review?: ClaimReviewContext | null;
	/** The retiree's other claims (MD grade sees these instead of a balance). */
	pastClaims?: PastClaim[];
	/** Staff view: the retiree's profile. Public form: `profile`. */
	retireeProfile?: RetireeProfile | null;
	profile?: RetireeProfile | null;
	profileRequired?: boolean;
	/** Approved claim with rejected lines: raise these again in a fresh claim. */
	rejectedLines?: RejectedLine[];
	/** Accepted bill dates for this submission (last 3 months). */
	billDateWindow?: BillDateWindow | null;
	/** Administrators: expedite reminder available. */
	canRemind?: boolean;
	isAdmin?: boolean;
	/** The logged-in user is on the medical escalation team. */
	isEscalation?: boolean;
}

export interface MedicalClaimEnrollmentInfo {
	financialYear: number;
	/** Spouse premium paid. false = only SELF claims are allowed. */
	spouseCovered: boolean;
	spouseName?: string | null;
}

export interface MedicalClaimMutationResponse {
	success?: boolean;
	message?: string;
	mailSent?: boolean;
	data?: MedicalClaimDetail;
}

export type MedicalClaimExportFormat = "xlsx" | "csv";

export type MedicalClaimExportQueueResponse = {
	success: boolean;
	message: string;
	jobId: string;
	logId: string;
	pollUrl: string;
};

export type MedicalClaimExportJobStatus =
	| "waiting"
	| "active"
	| "delayed"
	| "prioritized"
	| "completed"
	| "failed";

export type MedicalClaimExportStatusResponse = {
	success: boolean;
	jobId: string;
	status: MedicalClaimExportJobStatus;
	downloadUrl: string | null;
	failedReason?: string;
};

export type GradeEligibilityRow = {
	value?: string; // GradeEligibility row id (uuid), not used
	label?: string; // grade name, e.g. "EG-1A"
	grade?: string; // accepted in case another endpoint returns this shape
	annualCap: number | string | null;
};

/** Response of POST /:id/remind. */
export type MedicalClaimReminderResult = {
	message: string;
	recipients: string[];
	lastReminderAt: string;
};

/** Response row of PATCH /:id/bills/approved-amounts. */
export type ReviewedBill = {
	id: string;
	approved: boolean;
	approvedClaimAmount: number | null;
	remarks: string | null;
};

// ── Access + escalation team ─────────────────────────────────────────────────

/** GET /medi-claim/me/access */
export type MedicalClaimAccess = {
	isAdmin: boolean;
	isEscalation: boolean;
	canViewAllClaims: boolean;
	canRemind: boolean;
	canManageEscalationTeam: boolean;
};

export type EscalationMember = {
	id: string;
	name: string;
	email: string | null;
	isActive: boolean;
};

export type EscalationHistoryEntry = {
	id: string;
	at: string;
	by: string | null;
	summary: string;
};

/** GET/PUT /medi-claim/settings/escalation-team */
export type EscalationTeam = {
	members: EscalationMember[];
	extraEmails: string[];
	/** settings = saved here; env = MEDICLAIM_ESCALATION_EMAILS fallback. */
	source: "settings" | "env";
	envEmails: string[];
	updatedAt: string | null;
	updatedBy: string | null;
	history: EscalationHistoryEntry[];
};

export type EscalationTeamInput = {
	userIds: string[];
	extraEmails: string[];
};
