import type { YearEndInfo } from "./yearEnd.types";

/**
 * The yearly retiree enrollment list: HR uploads an Excel once a year, the
 * rows are saved, and claims are initiated from the list.
 */

export type EnrollmentListTab =
	| "all"
	| "not_initiated"
	| "awaiting"
	| "in_progress"
	| "needs_fixing";

/** One status per retiree, worked out by the server from their claims. */
export type EnrollmentStatus =
	| "NOT_INITIATED"
	| "AWAITING_RETIREE"
	| "IN_PROGRESS"
	| "COMPLETED"
	/** Started, never submitted, and the year ended. */
	| "EXPIRED";

export type EnrollmentRemaining = {
	grade: string;
	/** MD (no limit): show "No limit", never a balance. */
	unlimited?: boolean;
	annualCap: number;
	used: number;
	held: number;
	remaining: number;
	/** EG grades only. */
	hospitalisation: {
		annualCap: number;
		used: number;
		held: number;
		remaining: number;
	} | null;
} | null;

export interface EnrollmentRow {
	id: string;
	/** Start year: 2026 = Apr 2026 to Mar 2027. */
	financialYear: number;
	ticketNumber: string;
	employeeName: string;
	grade: string | null;
	location: string | null;
	email: string | null;
	mobile: string | null;
	spouseCovered: boolean;
	spouseName: string | null;
	premiumAmount: string | number | null;
	spousePremiumAmount: string | number | null;
	status: EnrollmentStatus;
	claimCount: number;
	latestClaim: {
		id: string;
		status: string;
		referenceNumber: string;
		created_at: string;
	} | null;
	/** What is missing before this retiree can be initiated, e.g. ["email"]. */
	missing: string[];
	canInitiate: boolean;
	remaining: EnrollmentRemaining;
}

export type EnrollmentTabCounts = {
	all: number;
	notInitiated: number;
	awaiting: number;
	inProgress: number;
	needsFixing: number;
};

export interface EnrollmentListParams {
	/** Omit for the current financial year. */
	financialYear?: number;
	tab: EnrollmentListTab;
	search?: string;
	pageIndex: number;
	pageSize: number;
}

export interface EnrollmentListResult {
	rows: EnrollmentRow[];
	totalCount: number;
	counts: EnrollmentTabCounts;
	currentFinancialYear: number;
	/** Where the current financial year stands (reminder period). */
	yearEnd: YearEndInfo | null;
}

/** Add / edit form. Only ticket number and name are mandatory. */
export interface EnrollmentFormValues {
	ticketNumber: string;
	employeeName: string;
	email: string;
	mobile: string;
	grade: string;
	location: string;
	spouseCovered: boolean;
	spouseName: string;
	premiumAmount: string;
	spousePremiumAmount: string;
}

export type EnrollmentFormErrors = Partial<
	Record<keyof EnrollmentFormValues, string>
>;

/* -------------------------------------------------------------------------- */
/* Excel upload                                                                */
/* -------------------------------------------------------------------------- */

/** Canonical upload columns, in template order. */
export const ENROLLMENT_IMPORT_COLUMNS = [
	"ticketNumber",
	"employeeName",
	"email",
	"mobile",
	"grade",
	"location",
	// Spouse columns paused: spouse details now come from the retiree profile.
	// "spouseCovered",
	// "spouseName",
	"premiumAmount",
	// "spousePremiumAmount",
] as const;

export type EnrollmentImportColumn = (typeof ENROLLMENT_IMPORT_COLUMNS)[number];

/** A row after browser-side checking. */
export type ParsedEnrollmentRow = {
	row: number; // 1-based sheet row, header = 1
	values: Record<EnrollmentImportColumn, string>;
	errors: Partial<Record<EnrollmentImportColumn, string>>;
	warnings: string[];
	isValid: boolean;
};

export type ParsedEnrollmentFile = {
	fileName: string;
	rows: ParsedEnrollmentRow[];
	validCount: number;
	invalidCount: number;
	/** Fatal problems (missing columns, empty sheet, too many rows). */
	fileErrors: string[];
};

/** What the server reports for each uploaded row. */
export type EnrollmentImportRowResult = {
	row: number;
	ticketNumber: string;
	status: "created" | "updated" | "rejected";
	errors: Array<{ field: string; message: string }>;
	warnings: string[];
};

export type EnrollmentImportResult = {
	logId?: string;
	financialYear: number;
	totalRows: number;
	created: number;
	updated: number;
	rejected: number;
	results: EnrollmentImportRowResult[];
};

/* -------------------------------------------------------------------------- */
/* Initiate all                                                                */
/* -------------------------------------------------------------------------- */

export type InitiateAllPreview = {
	total: number;
	/** No claim yet, and has an email and mobile. */
	ready: number;
	alreadyInitiated: number;
	/** No claim yet, but email or mobile is missing. */
	missingContact: number;
};

export type InitiateAllStart = {
	jobId: string;
	logId: string;
	ready: number;
	skipped: { alreadyInitiated: number; missingContact: number };
};

export type InitiateAllJobStatus =
	| "waiting"
	| "delayed"
	| "active"
	| "completed"
	| "failed";

export type InitiateAllProgress = {
	status: InitiateAllJobStatus;
	totalRows: number;
	processedRows: number;
	failedRows: number;
	errors: Array<{ row?: number; field?: string; message?: string }>;
	failedReason?: string;
};
