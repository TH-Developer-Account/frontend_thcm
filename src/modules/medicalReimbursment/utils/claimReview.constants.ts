import type {
	BillDateWindow,
	StageSla,
} from "../types/medicalClaimListing.types";

/* -------------------------------------------------------------------------- */
/* Medical claim — line-item review, MD grade, bill dates, SLA                */
/*                                                                            */
/* Mirrors backend modules/medi-claim/mediclaim.constants.ts. The backend     */
/* re-checks every rule; these exist so the screen can explain them first.    */
/* -------------------------------------------------------------------------- */

/** Reasons an approver picks for a line ("Remarks" dropdown). OTHER needs text. */
export const REMARK_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
	{ value: "BILL_BEYOND_3_MONTHS", label: "Bill beyond 3 months" },
	{ value: "DUPLICATE_BILL", label: "Duplicate bill" },
	{ value: "BILL_NOT_LEGIBLE", label: "Bill not legible" },
	{ value: "NOT_COVERED", label: "Not covered under the scheme" },
	{ value: "PRESCRIPTION_MISSING", label: "Prescription missing" },
	{ value: "AMOUNT_MISMATCH", label: "Amount does not match the bill" },
	{ value: "PARTIALLY_ADMISSIBLE", label: "Partially admissible" },
	{ value: "OTHER", label: "Other" },
];

export const OTHER_REMARK_CODE = "OTHER";

export const getRemarkLabel = (code?: string | null): string | null =>
	REMARK_OPTIONS.find((option) => option.value === code)?.label ?? null;

/** "Bill beyond 3 months — scanned copy" (same text the server stores). */
export const composeRemarks = (
	code: string | null | undefined,
	text: string | null | undefined,
): string => {
	const note = text?.trim() ?? "";
	const label = code && code !== OTHER_REMARK_CODE ? getRemarkLabel(code) : null;
	if (label && note) return `${label} — ${note}`;
	return label ?? note;
};

/**
 * Grades with no limit (MD): every bill is processed whatever the amount, and
 * the retiree never sees a balance — only their past claims. The server also
 * sends `unlimited: true` on the claim; this is the fallback by grade name.
 */
export const UNLIMITED_GRADES = ["MD"] as const;

export const isUnlimitedGrade = (grade?: string | null): boolean =>
	(UNLIMITED_GRADES as readonly string[]).includes(
		String(grade ?? "").trim().toUpperCase(),
	);

/** Only bills dated within this many months (and never in the future). */
export const BILL_MAX_AGE_MONTHS = 3;

/** Working days each approval stage may take before it is escalated. */
export const APPROVAL_SLA_WORKING_DAYS = 3;

const pad = (value: number) => String(value).padStart(2, "0");

/** Today in the browser's time zone, YYYY-MM-DD. */
export const localYmd = (date: Date = new Date()): string =>
	`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "2026-05-31" minus 3 months = "2026-02-28" (clamped to the month's last day). */
export function subtractMonthsYmd(ymd: string, months: number): string {
	const [year, month, day] = ymd.split("-").map(Number);
	const target = new Date(Date.UTC(year, month - 1 - months, 1));
	const lastDay = new Date(
		Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
	).getUTCDate();
	return `${target.getUTCFullYear()}-${pad(target.getUTCMonth() + 1)}-${pad(
		Math.min(day, lastDay),
	)}`;
}

/** Accepted bill dates for a submission made on `reference` (YYYY-MM-DD). */
export const getBillDateWindow = (reference?: string | null): BillDateWindow => {
	const max = reference && /^\d{4}-\d{2}-\d{2}/.test(reference)
		? reference.slice(0, 10)
		: localYmd();
	return { min: subtractMonthsYmd(max, BILL_MAX_AGE_MONTHS), max };
};

/** "16 Sep 2026" from YYYY-MM-DD (a calendar date: no time zone involved). */
export const formatYmdShort = (ymd?: string | null): string => {
	if (!ymd) return "";
	const [year, month, day] = ymd.slice(0, 10).split("-").map(Number);
	if (!year || !month || !day) return ymd;
	return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	});
};

export const formatDateTime = (value?: string | null): string => {
	if (!value) return "";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "";
	return date.toLocaleString("en-IN", {
		day: "2-digit",
		month: "short",
		hour: "2-digit",
		minute: "2-digit",
	});
};

/** Short SLA text for tables: "Overdue (due 23 Dec, 4:00 pm)" / "2 working days left". */
export const describeSla = (
	sla?: StageSla | null,
): { label: string; tone: "danger" | "warning" | "info" } | null => {
	if (!sla) return null;
	if (sla.overdue) {
		return { label: `Overdue since ${formatDateTime(sla.dueAt)}`, tone: "danger" };
	}
	if (sla.workingDaysLeft <= 1) {
		return { label: `Due ${formatDateTime(sla.dueAt)}`, tone: "warning" };
	}
	return {
		label: `${sla.workingDaysLeft} working days left`,
		tone: "info",
	};
};
