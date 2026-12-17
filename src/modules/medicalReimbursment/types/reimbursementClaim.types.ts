import type { FileUploadValue } from "../../../components/ui/FileUpload/fileUpload.types";

export type ReimbursementClaimFormMode = "edit" | "view";
export type ReimbursementClaimActor =
	| "creator"
	| "approver"
	| "externalApprover";
export type CoverageType = "SELF" | "SPOUSE" | "BOTH" | "";

export interface ReimbursementClaimFormValues {
	location: string;
	employeeName: string;
	ticketNumber: string;
	grade: string;
	coverageType: CoverageType;
	spouseName: string;
	companySettledAmount: string;
	declarationAccepted: boolean;
	claimDate: string;
	medicalAdvanceAmount?: string;
	employeeSignature?: string;
}

export type ReimbursementClaimFormErrors = Partial<
	Record<keyof ReimbursementClaimFormValues | "form", string>
>;

export type ClaimHeadKey =
	| "visitFees"
	| "medical"
	| "ophthalmic"
	| "healthCheckup"
	| "excessHospitalization";

export type ReimbursementClaimAttachments = Record<
	ClaimHeadKey,
	FileUploadValue[]
>;

export const EMPTY_CLAIM_ATTACHMENTS: ReimbursementClaimAttachments = {
	visitFees: [],
	medical: [],
	ophthalmic: [],
	healthCheckup: [],
	excessHospitalization: [],
};

export type ClaimHead =
	| "VISIT_FEES"
	| "MEDICINES_INVESTIGATIONS"
	| "DENTAL_TREATMENT"
	| "OPHTHALMIC_TREATMENT"
	| "EXECUTIVE_HEALTH_CHECKUP"
	| "EXCESS_HOSPITALISATION";

export type PatientType = "SELF" | "SPOUSE";
/** The reviewer's decision on a line (kept on screen until the claim action). */
export type LineItemApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ClaimHeadRowBase {
	id: string;
	billNumber: string;
	billName: string;
	patient?: PatientType | "";
	billDate: string | undefined;
	amount: string;
	/** Local file selected while creating/editing a row — never an S3 key. */
	file: File | null;
	/** Normalized file (local or remote) used by the UI. */
	attachment?: FileUploadValue | null;
	fileName?: string | null;
	approvedClaimAmount?: string | null;
	approvalStatus?: LineItemApprovalStatus;
	remarks?: string | null;
	/** Reason picked from the remarks dropdown (REMARK_OPTIONS code). */
	remarkCode?: string | null;
	approved?: boolean;
	/** true for rows that exist on the server (have a real bill id). */
	isPersisted?: boolean;
	/** Rejected by an earlier stage: shown highlighted, not decidable now. */
	decisionLocked?: boolean;
	/** What the server holds now (the previous stage's decision, for TCS). */
	serverDecision?: "APPROVED" | "REJECTED" | null;
	/** One-line summary of earlier reviews, e.g. "Approver: approved ₹1,200". */
	previousReview?: string | null;
}

export interface ClaimHeadRow extends ClaimHeadRowBase {
	claimHead: ClaimHead;
	billDate: string;
}

export interface ClaimHeadFormRow extends ClaimHeadRowBase {
	claimHead: ClaimHead | "";
}

export type ClaimHeadSubmissionRow = ClaimHeadRow;

export interface ReimbursementClaimSubmission {
	values: ReimbursementClaimFormValues;
	attachments: ReimbursementClaimAttachments;
	lineItems: ClaimHeadSubmissionRow[];
	totalAmountEligible: number;
	lineItemsTotal: number;
}

export interface ApprovalStage {
	id: string;
	stageName?: string;
	approverName: string;
	status: string;
	comment?: string;
	actedOn?: string;
}

export type ClaimHeadValidationErrors = Record<string, string>;

/** Grade + annual cap. `eligibility` is null when the cap isn't known. */
export interface GradeOption {
	label: string;
	value: string;
	eligibility: number | null;
}

/** Where the claim form is being shown — drives what the claimant can see. */
export type MedicalClaimFormContext = "public" | "guest" | "internal";

/**
 * Hospitalisation bucket (EG grades only) — tracked separately from the
 * regular annual limit. Comes from the API's `liveEligibility.hospitalisation`.
 */
export interface HospitalisationSummary {
	annualCap: number;
	alreadySettled: number;
	/** Held by this retiree's other submitted-but-unsettled claims. */
	inProgressAmount: number;
	availableAmount: number;
}

/** One capped head inside the regular limit (EG: dental, health check-up). */
export interface SubLimitBucket {
	/** Cap per family per financial year. */
	annualCap: number;
	/** Settled + on hold in the retiree's OTHER claims this year. */
	used: number;
	availableAmount: number;
}

export interface OphthalmicSubLimit {
	/** Spectacles cap per person. */
	perPersonCap: number;
	/** Already claimed in this or the previous financial year → blocked. */
	blockedPatients: PatientType[];
}

/**
 * EG-grade sub-limits (API: liveEligibility.subLimits, null for other grades).
 * They sit INSIDE the regular ₹75,000 limit, they don't add to it.
 */
export interface EgSubLimits {
	dental: SubLimitBucket;
	healthCheckup: SubLimitBucket;
	ophthalmic: OphthalmicSubLimit;
}

/**
 * Live eligibility the API attaches to claim GET responses
 * (`data.liveEligibility`). Unlike the stored eligibleAmount /
 * alreadySettled snapshot, it reflects claims submitted since initiation
 * and the amount currently on hold.
 */
export interface LiveEligibility {
	annualCap: number;
	/** annualCap − alreadySettled. Holds are NOT subtracted here. */
	eligibleAmount: number;
	alreadySettled: number;
	/** On hold in the retiree's other in-progress claims. */
	inProgressAmount: number;
	/** eligibleAmount − inProgressAmount (floored at 0). */
	availableAmount: number;
	/** null for non-EG grades. */
	hospitalisation: HospitalisationSummary | null;
	/** EG only: dental / health check-up / spectacles limits. */
	subLimits?: EgSubLimits | null;
	/** MD grade: no limit at all (the numbers above are not shown). */
	unlimited?: boolean;
}
