import * as XLSX from "xlsx";

import { ENROLLMENT_IMPORT_COLUMNS } from "../types/medicalEnrollment.types";

const EXAMPLE: Record<(typeof ENROLLMENT_IMPORT_COLUMNS)[number], string> = {
	ticketNumber: "RE10214",
	employeeName: "Rahul Sharma",
	email: "rahul.sharma@example.com",
	mobile: "9876543210",
	grade: "EG-1A",
	location: "Jamshedpur",
	// spouseCovered: "YES",
	// spouseName: "Meena Sharma",
	premiumAmount: "12000",
	// spousePremiumAmount: "9000",
};

const WIDTH: Record<(typeof ENROLLMENT_IMPORT_COLUMNS)[number], number> = {
	ticketNumber: 16,
	employeeName: 26,
	email: 32,
	mobile: 16,
	grade: 12,
	location: 18,
	// spouseCovered: 16,
	// spouseName: 26,
	premiumAmount: 16,
	// spousePremiumAmount: 22,
};

const FIELD_GUIDE_ROWS: string[][] = [
	["Field", "Format", "Required", "Description"],
	[
		"ticketNumber",
		"Text",
		"Yes",
		"Retiree ticket number, e.g. RE10214. Must be unique in the file. Never changes for a retiree.",
	],
	[
		"employeeName",
		"Text",
		"Yes",
		"Full name (letters, spaces and . ' - only).",
	],
	[
		"email",
		"Email",
		"Yes",
		"The claim link is sent here. Fixed once the claim is initiated (only an administrator can correct it after that).",
	],
	[
		"mobile",
		"Text",
		"Yes",
		"10-digit Indian mobile starting 6-9. Must be unique in the file. It is the retiree's login, so it is fixed once the claim is initiated (only an administrator can correct it after that).",
	],
	[
		"grade",
		"Text",
		"Yes",
		"Grade, e.g. EG-1A or TM-3. Decides the yearly limit.",
	],
	["location", "Text", "No", "Plant or location."],
	/* Spouse guide rows paused (spouse details now come from the retiree profile).
	[
		"spouseCovered",
		"YES / NO",
		"No",
		"YES only when the spouse premium is paid for this financial year. Blank is treated as NO, and spouse claims are then blocked.",
	],
	["spouseName", "Text", "No", "Needed only when spouseCovered is YES."], */
	["premiumAmount", "Number", "No", "Retiree's premium for this year (information only)."],
	/* [
		"spousePremiumAmount",
		"Number",
		"No",
		"Spouse premium for this year (information only). It does not change the limits.",
	], */
	["", "", "", ""],
	[
		"Notes",
		"",
		"",
		"Keep row 1 as the header row. One retiree per row. The financial year (April to March) is chosen on the upload screen, not in the file.",
	],
];

export function downloadEnrollmentTemplate(): void {
	const workbook = XLSX.utils.book_new();

	const dataSheet = XLSX.utils.aoa_to_sheet([
		[...ENROLLMENT_IMPORT_COLUMNS],
		ENROLLMENT_IMPORT_COLUMNS.map((column) => EXAMPLE[column]),
	]);
	dataSheet["!cols"] = ENROLLMENT_IMPORT_COLUMNS.map((column) => ({
		wch: WIDTH[column],
	}));
	// Keep ticket and mobile as text so Excel does not change them.
	const textColumns = ["ticketNumber", "mobile"] as const;
	textColumns.forEach((column) => {
		const letter = String.fromCharCode(
			65 + ENROLLMENT_IMPORT_COLUMNS.indexOf(column),
		);
		const cell = dataSheet[`${letter}2`];
		if (cell) cell.t = "s";
	});
	XLSX.utils.book_append_sheet(workbook, dataSheet, "Retiree List");

	const guideSheet = XLSX.utils.aoa_to_sheet(FIELD_GUIDE_ROWS);
	guideSheet["!cols"] = [{ wch: 22 }, { wch: 14 }, { wch: 16 }, { wch: 84 }];
	XLSX.utils.book_append_sheet(workbook, guideSheet, "Field Guide");

	XLSX.writeFile(workbook, "medical-retiree-list-template.xlsx");
}
