import * as XLSX from "xlsx";

import {
	ENROLLMENT_IMPORT_COLUMNS,
	type EnrollmentImportColumn,
	type ParsedEnrollmentFile,
	type ParsedEnrollmentRow,
} from "../types/medicalEnrollment.types";

/**
 * Browser-side check of the yearly retiree list.
 *
 * The server checks again and is the authority; checking here lets HR fix the
 * sheet before it is uploaded. The rules mirror the server's
 * `validateEnrollmentRow`: ticket number, name, grade, email and mobile are
 * mandatory, every other cell is optional but must be well-formed when filled.
 */

export const MAX_ENROLLMENT_ROWS = 1000;

/** Columns that must exist in the header row. */
export const REQUIRED_ENROLLMENT_COLUMNS: EnrollmentImportColumn[] = [
	"ticketNumber",
	"employeeName",
	"grade",
	"email",
	"mobile",
];

export const ENROLLMENT_COLUMN_LABELS: Record<EnrollmentImportColumn, string> =
	{
		ticketNumber: "Ticket Number",
		employeeName: "Employee Name",
		email: "Email",
		mobile: "Mobile",
		grade: "Grade",
		location: "Location",
		// spouseCovered: "Spouse Covered",
		// spouseName: "Spouse Name",
		premiumAmount: "Premium Amount",
		// spousePremiumAmount: "Spouse Premium Amount",
	};

// Same spellings the server accepts.
const HEADER_ALIASES: Record<EnrollmentImportColumn, string[]> = {
	ticketNumber: [
		"ticketnumber",
		"ticketno",
		"ticket",
		"retireecode",
		"employeecode",
		"empcode",
	],
	employeeName: ["employeename", "name", "fullname", "retireename"],
	grade: ["grade"],
	location: ["location", "plant", "unit"],
	email: ["email", "emailid", "emailaddress", "employeeemail"],
	mobile: [
		"mobile",
		"mobilenumber",
		"mobileno",
		"phone",
		"phonenumber",
		"employeephonenumber",
	],
	/* Spouse aliases paused (spouse details now come from the retiree profile).
	spouseCovered: [
		"spousecovered",
		"spousecover",
		"spouseenrolled",
		"spousepremiumpaid",
		"spousecoverage",
	],
	spouseName: ["spousename"], */
	premiumAmount: [
		"premiumamount",
		"premium",
		"subscription",
		"subscriptionamount",
	],
	/* spousePremiumAmount: [
		"spousepremiumamount",
		"spousepremium",
		"spousesubscription",
		"spousesubscriptionamount",
	], */
};

const compactKey = (value: string): string =>
	value.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Maps the sheet's header cells to our column names. */
export function resolveEnrollmentColumns(headers: string[]) {
	const byField = {} as Record<EnrollmentImportColumn, string | undefined>;
	for (const field of ENROLLMENT_IMPORT_COLUMNS) {
		byField[field] = headers.find((header) =>
			HEADER_ALIASES[field].includes(compactKey(header)),
		);
	}
	const missing = REQUIRED_ENROLLMENT_COLUMNS.filter((field) => !byField[field]);
	return { byField, missing };
}

/* ------------------------------ normalisers ------------------------------- */

const NAME_PATTERN = /^[\p{L}][\p{L} .'-]*$/u;
const TICKET_PATTERN = /^[A-Z0-9-]{2,30}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GRADE_PATTERN = /^[A-Z0-9][A-Z0-9 -]{0,19}$/;

const YES = new Set(["yes", "y", "true", "1", "paid", "covered"]);
const NO = new Set(["no", "n", "false", "0", "unpaid", "notcovered"]);

export const normalizeTicket = (value: string): string =>
	value.trim().toUpperCase();

export const normalizeEmail = (value: string): string =>
	value.trim().toLowerCase();

/** 10-digit Indian mobile starting 6-9; accepts +91 / 91 / 0 prefixes. */
export function normalizeMobile(value: string): string | null {
	let digits = value.replace(/\D/g, "");
	if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
	else if (digits.length === 11 && digits.startsWith("0"))
		digits = digits.slice(1);
	return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** true / false, null when blank, undefined when not understood. */
export function parseYesNo(value: string): boolean | null | undefined {
	const text = value.trim().toLowerCase().replace(/[\s_-]+/g, "");
	if (text === "") return null;
	if (YES.has(text)) return true;
	if (NO.has(text)) return false;
	return undefined;
}

/** Non-negative amount; accepts commas and ₹ / Rs. undefined = not a number. */
export function parseAmount(value: string): number | null | undefined {
	const text = value.replace(/[₹,\s]/g, "").replace(/^rs\.?/i, "");
	if (text === "") return null;
	const amount = Number(text);
	return Number.isFinite(amount) && amount >= 0 ? amount : undefined;
}

export const cellToString = (value: unknown): string => {
	if (value === null || value === undefined) return "";
	// Excel stores phone numbers as numbers: 9876543210 → "9876543210".
	if (typeof value === "number") return String(value);
	return String(value).trim();
};

const isBlankRecord = (record: Record<string, unknown>): boolean =>
	!Object.values(record).some((value) => cellToString(value) !== "");

/* ------------------------------ validation -------------------------------- */

/** Validates already-extracted rows. Pure: no file access. */
export function validateEnrollmentRows(
	records: Array<Record<string, unknown>>,
	headers: string[],
	fileName = "enrollment.xlsx",
): ParsedEnrollmentFile {
	const fileErrors: string[] = [];
	const { byField, missing } = resolveEnrollmentColumns(headers);

	if (missing.length) {
		fileErrors.push(
			`Missing column(s): ${missing
				.map((field) => ENROLLMENT_COLUMN_LABELS[field])
				.join(", ")}. Download the template and keep its header row.`,
		);
	}

	const nonEmpty = records.filter((record) => !isBlankRecord(record));
	if (!nonEmpty.length && !missing.length) {
		fileErrors.push("The file has no data rows.");
	}
	if (nonEmpty.length > MAX_ENROLLMENT_ROWS) {
		fileErrors.push(
			`The file has ${nonEmpty.length} rows. Upload at most ${MAX_ENROLLMENT_ROWS} rows at a time.`,
		);
	}
	if (fileErrors.length) {
		return { fileName, rows: [], validCount: 0, invalidCount: 0, fileErrors };
	}

	const seenTicket = new Map<string, number>();
	const seenMobile = new Map<string, number>();
	const rows: ParsedEnrollmentRow[] = [];

	records.forEach((record, index) => {
		if (isBlankRecord(record)) return;
		const rowNumber = index + 2; // header is row 1

		const read = (field: EnrollmentImportColumn): string => {
			const header = byField[field];
			return header ? cellToString(record[header]) : "";
		};

		const values = {} as Record<EnrollmentImportColumn, string>;
		for (const field of ENROLLMENT_IMPORT_COLUMNS) values[field] = read(field);

		const errors: ParsedEnrollmentRow["errors"] = {};
		const warnings: string[] = [];

		const ticket = normalizeTicket(values.ticketNumber);
		if (!ticket) errors.ticketNumber = "Ticket number is required";
		else if (!TICKET_PATTERN.test(ticket))
			errors.ticketNumber =
				"Ticket number may only contain letters, numbers and hyphens";
		values.ticketNumber = ticket;

		const name = values.employeeName.replace(/\s+/g, " ");
		if (name.length < 2)
			errors.employeeName = "Employee name is required (at least 2 characters)";
		else if (!NAME_PATTERN.test(name))
			errors.employeeName = "Name may only contain letters, spaces and . ' -";
		values.employeeName = name;

		const grade = values.grade.trim().toUpperCase();
		if (!grade) errors.grade = "Grade is required";
		else if (!GRADE_PATTERN.test(grade))
			errors.grade = "Grade may only contain letters, numbers, spaces and hyphens";
		values.grade = grade;

		if (!values.email.trim()) errors.email = "Email is required";
		else {
			const email = normalizeEmail(values.email);
			if (EMAIL_PATTERN.test(email)) values.email = email;
			else errors.email = "Invalid email format";
		}

		let mobile: string | null = null;
		if (!values.mobile.trim()) errors.mobile = "Mobile is required";
		else {
			mobile = normalizeMobile(values.mobile);
			if (mobile) values.mobile = mobile;
			else
				errors.mobile =
					"Mobile must be a 10-digit Indian number starting with 6-9";
		}

		/* Spouse fields paused (spouse details now come from the retiree profile).
		const spouseCovered = parseYesNo(values.spouseCovered);
		if (spouseCovered === undefined)
			errors.spouseCovered = "Spouse covered must be YES or NO";

		const spouseName = values.spouseName.replace(/\s+/g, " ");
		if (spouseName && !NAME_PATTERN.test(spouseName))
			errors.spouseName = "Spouse name may only contain letters, spaces and . ' -";
		values.spouseName = spouseName; */

		const premium = parseAmount(values.premiumAmount);
		if (premium === undefined) errors.premiumAmount = "Premium must be a number";
		/* const spousePremium = parseAmount(values.spousePremiumAmount);
		if (spousePremium === undefined)
			errors.spousePremiumAmount = "Spouse premium must be a number";

		if (spouseCovered === true && !spouseName)
			warnings.push("Spouse is covered but no spouse name was given");
		if (spouseCovered === false && (spousePremium ?? 0) > 0)
			warnings.push("A spouse premium is listed but spouse covered is NO"); */

		// Same ticket / mobile twice in one file: the first row wins.
		if (!errors.ticketNumber) {
			const first = seenTicket.get(ticket);
			if (first !== undefined)
				errors.ticketNumber = `Duplicate of row ${first} in this file`;
			else seenTicket.set(ticket, rowNumber);
		}
		if (mobile && !errors.mobile) {
			const first = seenMobile.get(mobile);
			if (first !== undefined)
				errors.mobile = `Same mobile as row ${first} in this file`;
			else seenMobile.set(mobile, rowNumber);
		}

		rows.push({
			row: rowNumber,
			values,
			errors,
			warnings,
			isValid: Object.keys(errors).length === 0,
		});
	});

	const validCount = rows.filter((row) => row.isValid).length;
	return {
		fileName,
		rows,
		validCount,
		invalidCount: rows.length - validCount,
		fileErrors: [],
	};
}

/** Reads the first sheet of an .xlsx / .xls / .csv file and validates it. */
export async function parseEnrollmentFile(
	file: File,
): Promise<ParsedEnrollmentFile> {
	let workbook: XLSX.WorkBook;
	try {
		workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
	} catch {
		return {
			fileName: file.name,
			rows: [],
			validCount: 0,
			invalidCount: 0,
			fileErrors: ["This file could not be read. Upload an .xlsx, .xls or .csv file."],
		};
	}

	const sheet = workbook.Sheets[workbook.SheetNames[0] ?? ""];
	if (!sheet) {
		return {
			fileName: file.name,
			rows: [],
			validCount: 0,
			invalidCount: 0,
			fileErrors: ["The file has no sheets."],
		};
	}

	const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
		header: 1,
		defval: "",
		raw: true,
	});
	const headers = (grid[0] ?? []).map(cellToString);
	const records = grid.slice(1).map((cells) => {
		const record: Record<string, unknown> = {};
		headers.forEach((header, column) => {
			if (header) record[header] = cells[column];
		});
		return record;
	});

	return validateEnrollmentRows(records, headers, file.name);
}
