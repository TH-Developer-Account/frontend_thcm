import type { ClaimHead } from "../types/reimbursementClaim.types";

export const HOSPITALISATION_CLAIM_HEAD: ClaimHead = "EXCESS_HOSPITALISATION";
export const DENTAL_CLAIM_HEAD: ClaimHead = "DENTAL_TREATMENT";
export const OPHTHALMIC_CLAIM_HEAD: ClaimHead = "OPHTHALMIC_TREATMENT";
export const HEALTH_CHECKUP_CLAIM_HEAD: ClaimHead = "EXECUTIVE_HEALTH_CHECKUP";

/** Heads only EG grades can pick. */
export const EG_ONLY_CLAIM_HEADS: ClaimHead[] = [
	HOSPITALISATION_CLAIM_HEAD,
	DENTAL_CLAIM_HEAD,
];

/** Every claim head the API can return — used to label existing bills. */
export const ALL_CLAIM_HEAD_OPTIONS: Array<{
	label: string;
	value: ClaimHead;
}> = [
	{ label: "Visit Fees", value: "VISIT_FEES" },
	{ label: "Medicines & Investigations", value: "MEDICINES_INVESTIGATIONS" },
	{ label: "Dental Treatment", value: "DENTAL_TREATMENT" },
	{ label: "Ophthalmic Treatment", value: "OPHTHALMIC_TREATMENT" },
	{ label: "Executive Health Check-up", value: "EXECUTIVE_HEALTH_CHECKUP" },
	{ label: "Hospitalisation", value: "EXCESS_HOSPITALISATION" },
];

/** The heads every grade can pick (no hospitalisation, no dental). */
export const CLAIM_HEAD_OPTIONS = ALL_CLAIM_HEAD_OPTIONS.filter(
	(option) => !EG_ONLY_CLAIM_HEADS.includes(option.value),
);

/**
 * Heads a claimant can pick. Hospitalisation and dental are offered to EG
 * grades only (pass `isHospitalisationGrade(grade)`); the row schema and the
 * backend reject them for every other grade.
 */
export const getClaimHeadOptions = (allowHospitalisation: boolean) =>
	allowHospitalisation ? ALL_CLAIM_HEAD_OPTIONS : CLAIM_HEAD_OPTIONS;

export const getClaimHeadLabel = (value?: string | null): string =>
	ALL_CLAIM_HEAD_OPTIONS.find((option) => option.value === value)?.label ??
	(value || "--");

export const PATIENT_OPTIONS = [
	{ label: "Self", value: "SELF" },
	{ label: "Spouse", value: "SPOUSE" },
];
