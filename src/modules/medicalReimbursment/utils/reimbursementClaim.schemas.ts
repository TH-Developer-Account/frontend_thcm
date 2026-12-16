import { z } from "zod";

import type { EgSubLimits } from "../types/reimbursementClaim.types";
import {
	DENTAL_CLAIM_HEAD,
	HEALTH_CHECKUP_CLAIM_HEAD,
	HOSPITALISATION_CLAIM_HEAD,
	OPHTHALMIC_CLAIM_HEAD,
} from "./claimHead.constants";
import { DEFAULT_COUNTRY_CODE } from "../../../utils/phone";
/* -------------------------------------------------------------------------- */
/* Medical claim — zod schemas (single source of truth for validation)         */
/*                                                                            */
/* Mirrors backend/src/modules/mediclaim/mediclaim.validation.ts. The backend  */
/* re-validates everything; these exist so the user sees field-level errors   */
/* before a round trip. Keep the two in sync.                                 */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* Constants                                                                   */
/* -------------------------------------------------------------------------- */

export const COVERAGE_VALUES = ["SELF", "SPOUSE", "BOTH"] as const;

/** Regular (non-hospitalisation) heads — selectable by every grade. */
export const CLAIM_HEAD_VALUES = [
	"VISIT_FEES",
	"MEDICINES_INVESTIGATIONS",
	"OPHTHALMIC_TREATMENT",
	"EXECUTIVE_HEALTH_CHECKUP",
] as const;

/**
 * Every head the API can return. EXCESS_HOSPITALISATION and DENTAL_TREATMENT
 * are selectable for EG grades only (see `allowHospitalisation` on the row
 * schema). Hospitalisation has its own limit; dental sits inside the regular
 * annual limit with its own ₹20,000 cap.
 */
export const ALL_CLAIM_HEAD_VALUES = [
	...CLAIM_HEAD_VALUES,
	"DENTAL_TREATMENT",
	"EXCESS_HOSPITALISATION",
] as const;

export const PATIENT_VALUES = ["SELF", "SPOUSE"] as const;

export const NAME_REGEX = /^[\p{L}][\p{L}\s.'-]*$/u;
export const TICKET_REGEX = /^[A-Za-z0-9-]+$/;
/**
 * Bill / invoice number: letters and digits, plus "-" and "/" inside
 * (e.g. MI-5532, INV/2026/0412). The input upper-cases as you type
 * (sanitizeBillNumberInput); lower case is still accepted for older bills.
 */
export const BILL_NUMBER_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9/-]*[A-Za-z0-9])?$/;
export const AMOUNT_REGEX = /^(\d+(\.\d{0,2})?|\.\d{1,2})$/; // matches sanitizeAmountInput output
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const MOBILE_REGEX = /^[6-9]\d{9}$/; // Indian mobile numbers
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sanity ceiling for a single bill (₹10 lakh) — catches typos like an extra zero. */
export const MAX_BILL_AMOUNT = 10_00_000;
export const MAX_REMARKS_LENGTH = 500;
/** Character limit for the approve / clarify reason box (ClaimActions). */
export const MAX_REASON_LENGTH = 1000;

const inr = new Intl.NumberFormat("en-IN", {
	style: "currency",
	currency: "INR",
	maximumFractionDigits: 2,
});

/** Today as YYYY-MM-DD in the user's local timezone (not UTC). */
export const todayIso = (): string => {
	const d = new Date();
	const mm = String(d.getMonth() + 1).padStart(2, "0");
	const dd = String(d.getDate()).padStart(2, "0");
	return `${d.getFullYear()}-${mm}-${dd}`;
};

/**
 * true when the YYYY-MM-DD date is today or earlier.
 * Must return a plain boolean: zod's refine treats any truthy value as valid.
 */
export const isNotInFuture = (value: string): boolean => value <= todayIso();

/* -------------------------------------------------------------------------- */
/* Building blocks                                                             */
/* -------------------------------------------------------------------------- */

const requiredText = (label: string, max = 100) =>
	z
		.string({ message: `${label} is required.` })
		.trim()
		.min(1, `${label} is required.`)
		.max(max, `${label} must be at most ${max} characters.`);

const personName = (label: string) =>
	requiredText(label).regex(
		NAME_REGEX,
		`${label} can only contain letters, spaces and . ' -`,
	);

const isoDate = (label: string) =>
	z
		.string({ message: `${label} is required.` })
		.trim()
		.min(1, `${label} is required.`)
		.regex(ISO_DATE_REGEX, `${label} must be a valid date.`)
		.refine(
			(v) => !Number.isNaN(new Date(`${v}T00:00:00`).getTime()),
			`${label} must be a valid date.`,
		);

/** Required date, today or in the past. */
const pastOrPresentDate = (label: string) =>
	isoDate(label).refine(isNotInFuture, `${label} cannot be in the future.`);

/** Positive money, kept as a string because the form stores amounts as strings. */
const positiveAmount = (label = "Amount", max = MAX_BILL_AMOUNT) =>
	z
		.string({ message: `${label} is required.` })
		.trim()
		.min(1, `${label} is required.`)
		.regex(
			AMOUNT_REGEX,
			`Enter a valid ${label.toLowerCase()} (numbers only, max 2 decimals).`,
		)
		.refine((v) => Number(v) > 0, `${label} must be greater than 0.`)
		.refine(
			(v) => Number(v) <= max,
			`${label} cannot exceed ${inr.format(max)}.`,
		);

/** Money that may be 0 (e.g. an approver approving 0 with a remark). */
const nonNegativeAmount = (label: string) =>
	z
		.string({ message: `${label} is required.` })
		.trim()
		.min(1, `${label} is required.`)
		.regex(
			AMOUNT_REGEX,
			`Enter a valid ${label.toLowerCase()} (numbers only, max 2 decimals).`,
		);

const requireSpouseName = (
	value: { coverageType?: string; spouseName?: string },
	ctx: z.RefinementCtx,
) => {
	const name = value.spouseName?.trim() ?? "";
	const needsSpouse =
		value.coverageType === "SPOUSE" || value.coverageType === "BOTH";
	if (needsSpouse && !name) {
		ctx.addIssue({
			code: "custom",
			path: ["spouseName"],
			message: "Spouse name is required.",
		});
		return;
	}
	if (name && needsSpouse && !NAME_REGEX.test(name)) {
		ctx.addIssue({
			code: "custom",
			path: ["spouseName"],
			message: "Spouse name can only contain letters, spaces and . ' -",
		});
	}
};

const INDIAN_MOBILE_PREFIX = /^(\+91|91|0)(?=\d{10}$)/;

/** "+91 99999-99999" / "099999 99999" -> "9999999999". */
export const toIndianNationalMobile = (value: string): string =>
	value.replace(/[\s-]/g, "").replace(INDIAN_MOBILE_PREFIX, "");

/** National number for the selected country code (spaces and hyphens removed). */
export const toNationalMobile = (countryCode: string, value: string): string =>
	countryCode === DEFAULT_COUNTRY_CODE
		? toIndianNationalMobile(value)
		: value.replace(/[\s-]/g, "");

export const OTHER_COUNTRY_MOBILE_REGEX = /^\d{6,14}$/;

/* -------------------------------------------------------------------------- */
/* 1. Initiation (THCM user starts a claim; also validates each import row)    */
/* -------------------------------------------------------------------------- */

export const medicalClaimInitiationSchema = z.object({
	employeeName: personName("Employee name").refine(
		(v) => v.length >= 2,
		"Employee name must be at least 2 characters.",
	),
	ticketNumber: requiredText("Ticket number", 20).regex(
		TICKET_REGEX,
		"Ticket number can only contain letters, numbers and hyphens.",
	),
	email: z
		.string({ message: "Employee email is required." })
		.trim()
		.min(1, "Employee email is required.")
		.max(254, "Email is too long.")
		.regex(EMAIL_REGEX, "Enter a valid email address.")
		.transform((v) => v.toLowerCase()),
	mobile: z
		.string({ message: "Phone number is required." })
		.trim()
		.min(1, "Phone number is required.")
		.transform(toIndianNationalMobile)
		.pipe(
			z
				.string()
				.regex(
					MOBILE_REGEX,
					"Enter a valid 10-digit mobile number starting with 6-9.",
				),
		),
});
export type MedicalClaimInitiationInput = z.infer<
	typeof medicalClaimInitiationSchema
>;

export const medicalClaimInitiationFormSchema = medicalClaimInitiationSchema
	.omit({ mobile: true })
	.extend({
		// Country code is its own field; `mobile` stays the national number.
		countryCode: z
			.string()
			.regex(/^\+\d{1,4}$/, "Select a valid country code."),
		mobile: z
			.string({ message: "Phone number is required." })
			.trim()
			.min(1, "Phone number is required."),
		status: z.string().optional(),
		referenceNumber: z.string().optional(),
	})
	.superRefine((value, ctx) => {
		if (!value.mobile) return; // "required" is already reported
		const national = toNationalMobile(value.countryCode, value.mobile);
		if (value.countryCode === DEFAULT_COUNTRY_CODE) {
			if (!MOBILE_REGEX.test(national)) {
				ctx.addIssue({
					code: "custom",
					path: ["mobile"],
					message: "Enter a valid 10-digit mobile number starting with 6-9.",
				});
			}
			return;
		}
		if (!OTHER_COUNTRY_MOBILE_REGEX.test(national)) {
			ctx.addIssue({
				code: "custom",
				path: ["mobile"],
				message: "Enter a valid mobile number.",
			});
		}
	});

export type MedicalClaimInitiationFormValues = z.infer<
	typeof medicalClaimInitiationFormSchema
>;

/* -------------------------------------------------------------------------- */
/* 2. Claim header (public token form, guest portal, THCM view)                */
/* -------------------------------------------------------------------------- */

export interface HeaderSchemaOptions {
	/** Grades the user may pick (from the backend grade list). Empty = don't check. */
	allowedGrades?: readonly string[];
}

const gradeField = (allowedGrades?: readonly string[]) =>
	z
		.string({ message: "Select a grade." })
		.trim()
		.min(1, "Select a grade.")
		.refine(
			(v) => !allowedGrades?.length || allowedGrades.includes(v),
			"Select a valid grade.",
		);

const optionalAdvance = z
	.union([z.literal(""), positiveAmount("Advance amount")])
	.optional();

export const createReimbursementClaimHeaderSchema = ({
	allowedGrades,
}: HeaderSchemaOptions = {}) =>
	z
		.object({
			location: requiredText("Location"),
			employeeName: personName("Employee name"),
			// Prefilled by HR at initiation and never editable by the claimant —
			// validated only for format when present.
			ticketNumber: z
				.string()
				.trim()
				.max(20, "Ticket number must be at most 20 characters.")
				.refine(
					(v) => !v || TICKET_REGEX.test(v),
					"Ticket number can only contain letters, numbers and hyphens.",
				)
				.optional(),
			grade: gradeField(allowedGrades),
			coverageType: z.enum(COVERAGE_VALUES, {
				message: "Select a coverage type.",
			}),
			spouseName: z.string().trim().max(100, "Spouse name is too long."),
			claimDate: pastOrPresentDate("Date"),
			declarationAccepted: z
				.boolean()
				.refine(
					(v) => v === true,
					"Please accept the declaration to continue.",
				),
			// Read-only, pulled from records - never validated as user input.
			companySettledAmount: z.string().optional(),
			medicalAdvanceAmount: optionalAdvance,
			employeeSignature: z.string().trim().max(100).optional(),
		})
		.superRefine(requireSpouseName);

/** "Submit Claim" - everything is required. */
export const reimbursementClaimHeaderSchema =
	createReimbursementClaimHeaderSchema();
export type ReimbursementClaimHeaderInput = z.infer<
	typeof reimbursementClaimHeaderSchema
>;

/**
 * "Save as Draft" - nothing is required (partial saves are the point of a
 * draft), but anything that IS filled in must still be well-formed.
 */
export const reimbursementClaimDraftSchema = z
	.object({
		ticketNumber: z.string().trim().max(20).optional(),
		grade: z.string().trim().max(20, "Select a valid grade.").optional(),
		location: z
			.string()
			.trim()
			.max(100, "Location must be at most 100 characters.")
			.optional(),
		coverageType: z.union([z.literal(""), z.enum(COVERAGE_VALUES)]).optional(),
		spouseName: z
			.string()
			.trim()
			.max(100, "Spouse name is too long.")
			.optional(),
		employeeName: z.string().trim().max(100).optional(),
		claimDate: z
			.string()
			.optional()
			.refine((v) => !v || isNotInFuture(v), "Date cannot be in the future."),
		declarationAccepted: z.boolean().optional(),
		companySettledAmount: z.string().optional(),
		medicalAdvanceAmount: optionalAdvance,
		employeeSignature: z.string().trim().max(100).optional(),
	})
	.superRefine((value, ctx) => {
		const name = value.spouseName?.trim();
		if (name && !NAME_REGEX.test(name)) {
			ctx.addIssue({
				code: "custom",
				path: ["spouseName"],
				message: "Spouse name can only contain letters, spaces and . ' -",
			});
		}
	});

/* -------------------------------------------------------------------------- */
/* 3. One claim-head (bill) row                                                */
/* -------------------------------------------------------------------------- */

export interface ClaimHeadRowSchemaOptions {
	/** Eligibility window (YYYY-MM-DD). Bills outside it are rejected. */
	yearStart?: string;
	yearEnd?: string;
	/**
	 * Accepted bill dates (YYYY-MM-DD, inclusive): only bills from the last 3
	 * months, never a future date. Same rule as the server.
	 */
	billDateMin?: string;
	billDateMax?: string;
	/**
	 * true for EG grades — lets EXCESS_HOSPITALISATION through. Everyone else
	 * gets "available for EG grades only".
	 */
	allowHospitalisation?: boolean;
}

/** "16 Sep 2026" from YYYY-MM-DD. */
const formatBillDate = (ymd: string): string => {
	const [year, month, day] = ymd.split("-").map(Number);
	return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	});
};

export const createClaimHeadRowSchema = ({
	yearStart,
	yearEnd,
	billDateMin,
	billDateMax,
	allowHospitalisation = false,
}: ClaimHeadRowSchemaOptions = {}) =>
	z
		.object({
			id: z.string().optional(),
			claimHead: z
				.string({ message: "Claim head is required." })
				.min(1, "Claim head is required.")
				.refine(
					(v) => allowHospitalisation || v !== HOSPITALISATION_CLAIM_HEAD,
					"Hospitalisation cover is available for EG grades only.",
				)
				.refine(
					(v) => allowHospitalisation || v !== DENTAL_CLAIM_HEAD,
					"Dental cover is available for EG grades only.",
				)
				.pipe(
					z.enum(ALL_CLAIM_HEAD_VALUES, {
						message: "Select a valid claim head.",
					}),
				),
			billNumber: requiredText("Bill number", 50).regex(
				BILL_NUMBER_REGEX,
				"Bill number can only contain letters, numbers, - and / (and must start and end with a letter or number).",
			),
			billName: requiredText("Bill description", 150),
			billDate: pastOrPresentDate("Bill date"),
			amount: positiveAmount("Amount"),
			patient: z.enum(PATIENT_VALUES).or(z.literal("")).nullish(),
			// Either a freshly picked File or an already-uploaded remote file.
			file: z.custom<File>().nullish(),
			attachment: z
				.object({ file: z.custom<File>().nullish(), url: z.string().nullish() })
				.passthrough()
				.nullish(),
		})
		.passthrough()
		.superRefine((row, ctx) => {
			// EG spectacles are limited per person, so the bill must say whose it is.
			if (
				allowHospitalisation &&
				row.claimHead === OPHTHALMIC_CLAIM_HEAD &&
				!row.patient
			) {
				ctx.addIssue({
					code: "custom",
					path: ["patient"],
					message: "Select who the spectacles are for.",
				});
			}
			if (!row.file && !row.attachment?.file && !row.attachment?.url) {
				ctx.addIssue({
					code: "custom",
					path: ["attachment"],
					message: "Attachment is required.",
				});
			}
			if (yearStart && row.billDate < yearStart) {
				ctx.addIssue({
					code: "custom",
					path: ["billDate"],
					message: `Bill date must be on or after ${yearStart}.`,
				});
			}
			if (yearEnd && row.billDate > yearEnd) {
				ctx.addIssue({
					code: "custom",
					path: ["billDate"],
					message: `Bill date must be on or before ${yearEnd}.`,
				});
			}
			if (billDateMax && row.billDate > billDateMax) {
				ctx.addIssue({
					code: "custom",
					path: ["billDate"],
					message: "Future-dated bills are not accepted.",
				});
			}
			if (billDateMin && row.billDate < billDateMin) {
				ctx.addIssue({
					code: "custom",
					path: ["billDate"],
					message: `Only bills from the last 3 months are accepted (dated on or after ${formatBillDate(billDateMin)}).`,
				});
			}
		});
export type ClaimHeadRowInput = z.infer<
	ReturnType<typeof createClaimHeadRowSchema>
>;

/* -------------------------------------------------------------------------- */
/* 4. Whole submission: header + rows + eligibility limits                     */
/* -------------------------------------------------------------------------- */

export interface SubmitSchemaOptions
	extends ClaimHeadRowSchemaOptions, HeaderSchemaOptions {
	/**
	 * Regular limit still available: annual limit − settled − on hold in the
	 * retiree's other in-progress claims.
	 */
	remainingAmount?: number;
	/** On hold in other in-progress claims — only used to explain the error. */
	heldAmount?: number;
	/**
	 * Hospitalisation limit still available (EG only). Hospitalisation bills
	 * count against this, never against `remainingAmount`.
	 */
	hospitalisationRemainingAmount?: number;
	/** On hold in other in-progress hospitalisation claims (error text only). */
	hospitalisationHeldAmount?: number;
	/**
	 * EG sub-limits from the API (liveEligibility.subLimits): dental,
	 * health check-up and spectacles. null/undefined → not an EG grade.
	 */
	subLimits?: EgSubLimits | null;
	/**
	 * From this year's retiree list: false = spouse premium not paid, so
	 * SPOUSE / BOTH cover is rejected. null / undefined = no list entry, no rule.
	 */
	spouseCovered?: boolean | null;
	/** true -> claimed total above the available amount is a hard error. */
	enforceRemaining?: boolean;
}

const billKey = (row: { claimHead?: string; billNumber?: string }) =>
	`${row.claimHead ?? ""}::${(row.billNumber ?? "").trim().toUpperCase()}`;

/**
 * EG sub-limits — same rules and wording as the backend
 * (mediclaim.sublimits.ts → evaluateSubLimits). Returns the first problem.
 */
export function evaluateSubLimits(
	rows: Array<{ claimHead?: string; amount?: string; patient?: string | null }>,
	subLimits: EgSubLimits,
): string | null {
	let dental = 0;
	let healthCheckup = 0;
	const spectacles = { SELF: 0, SPOUSE: 0 };
	for (const row of rows) {
		const amount = Number(row.amount) || 0;
		if (row.claimHead === DENTAL_CLAIM_HEAD) dental += amount;
		else if (row.claimHead === HEALTH_CHECKUP_CLAIM_HEAD) healthCheckup += amount;
		else if (
			row.claimHead === OPHTHALMIC_CLAIM_HEAD &&
			(row.patient === "SELF" || row.patient === "SPOUSE")
		) {
			spectacles[row.patient] += amount;
		}
	}

	if (dental > subLimits.dental.availableAmount + 0.001) {
		return `Dental total ${inr.format(dental)} exceeds the ${inr.format(subLimits.dental.availableAmount)} available (limit ${inr.format(subLimits.dental.annualCap)} per family per financial year).`;
	}
	if (healthCheckup > subLimits.healthCheckup.availableAmount + 0.001) {
		return `Health check-up total ${inr.format(healthCheckup)} exceeds the ${inr.format(subLimits.healthCheckup.availableAmount)} available (limit ${inr.format(subLimits.healthCheckup.annualCap)} per family per financial year).`;
	}
	for (const patient of ["SELF", "SPOUSE"] as const) {
		const who = patient === "SELF" ? "self" : "spouse";
		if (spectacles[patient] <= 0) continue;
		if (subLimits.ophthalmic.blockedPatients.includes(patient)) {
			return `Spectacles for ${who} were already claimed in this or the previous financial year. They can be claimed once in two financial years.`;
		}
		if (spectacles[patient] > subLimits.ophthalmic.perPersonCap + 0.001) {
			return `Spectacles total ${inr.format(spectacles[patient])} for ${who} exceeds the ${inr.format(subLimits.ophthalmic.perPersonCap)} limit per person.`;
		}
	}
	return null;
}

/**
 * The person on a spectacles line must be someone the claim covers:
 * Self cover -> Self only, Spouse cover -> Spouse only, Both -> either.
 * Returns the first problem, or null.
 */
export function findSpectaclePatientProblem(
	rows: Array<{ claimHead?: string; patient?: string | null }>,
	coverageType?: string,
): string | null {
	if (coverageType !== "SELF" && coverageType !== "SPOUSE") return null;
	const allowed = coverageType === "SELF" ? "SELF" : "SPOUSE";
	for (const row of rows) {
		if (row.claimHead !== OPHTHALMIC_CLAIM_HEAD) continue;
		if (row.patient && row.patient !== allowed) {
			return coverageType === "SELF"
				? "A spectacles bill is marked for the spouse, but this claim covers Self only. Change the bill or the coverage type."
				: "A spectacles bill is marked for Self, but this claim covers Spouse only. Change the bill or the coverage type.";
		}
	}
	return null;
}

const holdNote = (held: number | undefined, what: string) =>
	held && held > 0
		? ` ${inr.format(held)} is on hold for ${what} that are still in progress.`
		: "";

export const createReimbursementClaimSubmitSchema = ({
	remainingAmount,
	heldAmount,
	hospitalisationRemainingAmount,
	hospitalisationHeldAmount,
	subLimits,
	spouseCovered,
	enforceRemaining = true,
	allowedGrades,
	...rowOptions
}: SubmitSchemaOptions = {}) =>
	z
		.object({
			values: createReimbursementClaimHeaderSchema({ allowedGrades }),
			lineItems: z
				.array(createClaimHeadRowSchema(rowOptions))
				.min(1, "Add at least one claim line item before submitting.")
				.max(50, "A claim can have at most 50 bills."),
		})
		.superRefine(({ values, lineItems }, ctx) => {
			// Same rules as the server (mediclaim.enrollment.helper.ts).
			if (
				spouseCovered === false &&
				(values.coverageType === "SPOUSE" || values.coverageType === "BOTH")
			) {
				ctx.addIssue({
					code: "custom",
					path: ["values", "coverageType"],
					message:
						"Spouse cover is not active this financial year (spouse premium not paid). Only Self claims can be made.",
				});
			}
			const patientProblem = findSpectaclePatientProblem(
				lineItems,
				values.coverageType,
			);
			if (patientProblem) {
				ctx.addIssue({
					code: "custom",
					path: ["lineItems"],
					message: patientProblem,
				});
			}

			const seen = new Set<string>();
			for (const row of lineItems) {
				const key = billKey(row);
				if (seen.has(key)) {
					ctx.addIssue({
						code: "custom",
						path: ["lineItems"],
						message: `Bill ${row.billNumber} is added twice under the same claim head.`,
					});
					return;
				}
				seen.add(key);
			}

			if (!enforceRemaining) return;

			// Hospitalisation is its own bucket — it never eats into the
			// regular limit, and the regular limit never covers it.
			let standardTotal = 0;
			let hospitalisationTotal = 0;
			for (const row of lineItems) {
				if (row.claimHead === HOSPITALISATION_CLAIM_HEAD) {
					hospitalisationTotal += Number(row.amount);
				} else {
					standardTotal += Number(row.amount);
				}
			}

			if (
				typeof remainingAmount === "number" &&
				standardTotal > remainingAmount + 0.001
			) {
				ctx.addIssue({
					code: "custom",
					path: ["lineItems"],
					message: `Claimed total ${inr.format(standardTotal)} exceeds your available balance of ${inr.format(Math.max(remainingAmount, 0))}.${holdNote(heldAmount, "your other claims")}`,
				});
			}

			if (
				typeof hospitalisationRemainingAmount === "number" &&
				hospitalisationTotal > hospitalisationRemainingAmount + 0.001
			) {
				ctx.addIssue({
					code: "custom",
					path: ["lineItems"],
					message: `Hospitalisation total ${inr.format(hospitalisationTotal)} exceeds your available hospitalisation limit of ${inr.format(Math.max(hospitalisationRemainingAmount, 0))}.${holdNote(hospitalisationHeldAmount, "hospitalisation claims")}`,
				});
			}

			// EG sub-limits (dental, health check-up, spectacles) — these sit
			// inside the regular limit checked above.
			const subLimitProblem = subLimits
				? evaluateSubLimits(lineItems, subLimits)
				: null;
			if (subLimitProblem) {
				ctx.addIssue({
					code: "custom",
					path: ["lineItems"],
					message: subLimitProblem,
				});
			}
		});

/* -------------------------------------------------------------------------- */
/* 5. Approver-side (THCM users only)                                          */
/* -------------------------------------------------------------------------- */

/** Approver edits "Approved Amount" and ticks "Approve" on a line item. */
export const lineItemApprovalSchema = z
	.object({
		amount: positiveAmount("Claimed amount"),
		approvedClaimAmount: nonNegativeAmount("Approved amount"),
		remarks: z
			.string()
			.trim()
			.max(
				MAX_REMARKS_LENGTH,
				`Remarks must be at most ${MAX_REMARKS_LENGTH} characters.`,
			)
			.optional()
			.nullable(),
	})
	.superRefine((item, ctx) => {
		const claimed = Number(item.amount);
		const approved = Number(item.approvedClaimAmount);
		if (approved > claimed) {
			ctx.addIssue({
				code: "custom",
				path: ["approvedClaimAmount"],
				message: "Approved amount cannot exceed the claimed amount.",
			});
		}
		if (approved < claimed && !item.remarks?.trim()) {
			ctx.addIssue({
				code: "custom",
				path: ["remarks"],
				message:
					"Remarks are required when approving less than the claimed amount.",
			});
		}
	});

/** "Save remarks" button next to a line item. */
export const lineItemRemarksSchema = z.object({
	remarks: z
		.string({ message: "Remarks are required." })
		.trim()
		.min(1, "Remarks are required.")
		.max(
			MAX_REMARKS_LENGTH,
			`Remarks must be at most ${MAX_REMARKS_LENGTH} characters.`,
		),
});

/* -------------------------------------------------------------------------- */
/* 6. Eligibility (shown to guest AND THCM users)                              */
/* -------------------------------------------------------------------------- */

/**
 * Pure helper so every eligibility view shows the same numbers.
 *
 *   totalEligible — the annual limit
 *   settled       — already approved / closed
 *   held          — on hold in the retiree's OTHER in-progress claims
 *
 * remaining = what is actually left to claim (limit − settled − held).
 */
export function deriveEligibility(
	summary: { totalEligible: number; settled: number; held?: number },
	claimingNow = 0,
) {
	const held = Math.max(summary.held ?? 0, 0);
	const remaining = Math.max(summary.totalEligible - summary.settled - held, 0);
	const balanceAfter = remaining - claimingNow;
	const pct = (amount: number) =>
		summary.totalEligible
			? Math.min((amount / summary.totalEligible) * 100, 100)
			: 0;
	return {
		remaining,
		held,
		balanceAfter,
		isOverLimit: balanceAfter < -0.001,
		percentSettled: pct(summary.settled),
		percentHeld: pct(held),
		percentThisClaim: pct(Math.min(claimingNow, remaining)),
	};
}

/**
 * Financial year (Apr-Mar) containing `ref`. Eligibility is counted per FY —
 * same rule as the backend (mediclaim.validation.ts → getFinancialYear).
 */
export function getFinancialYear(ref: Date = new Date()) {
	const startYear =
		ref.getMonth() >= 3 ? ref.getFullYear() : ref.getFullYear() - 1;
	return {
		label: `FY ${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`,
		start: `${startYear}-04-01`,
		end: `${startYear + 1}-03-31`,
	};
}

/* -------------------------------------------------------------------------- */
/* Error mapping: zod issues -> the shapes the hooks already use              */
/* -------------------------------------------------------------------------- */

/** Header / initiation forms -> `{ fieldName: message }` (first message per field). */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
	const out: Record<string, string> = {};
	for (const issue of error.issues) {
		let key = issue.path[0];
		if (key === "values") key = issue.path[1]; // submit schema wraps header in `values`
		if (key === "lineItems") key = "form"; // shown in the claim-head banner
		const name = String(key ?? "form");
		if (!(name in out)) out[name] = issue.message;
	}
	return out;
}

/** One claim-head row -> the `${field}-${rowId}` keys ClaimHeadEntryTable expects. */
export function toRowErrors(
	rowId: string,
	error: z.ZodError,
): Record<string, string> {
	const out: Record<string, string> = {};
	for (const issue of error.issues) {
		const field = String(issue.path[0] ?? "form");
		const key = `${field === "attachment" ? "file" : field}-${rowId}`;
		if (!(key in out)) out[key] = issue.message;
	}
	return out;
}

/** First human-readable message — for toasts. */
export const firstErrorMessage = (
	error: z.ZodError,
	fallback = "Please check the highlighted fields.",
): string => error.issues[0]?.message ?? fallback;
