import { ENROLLMENT_IMPORT_COLUMNS } from "../types/medicalEnrollment.types";
import type { EnrollmentImportColumn } from "../types/medicalEnrollment.types";

const REQUIRED: ReadonlySet<EnrollmentImportColumn> = new Set([
	"ticketNumber",
	"employeeName",
	"grade",
	"email",
	"mobile",
]);

const EXAMPLE_ROWS: Array<Record<EnrollmentImportColumn, string>> = [
	{
		ticketNumber: "RE10214",
		employeeName: "Rahul Sharma",
		email: "rahul.sharma@example.com",
		mobile: "9876543210",
		grade: "EG-1A",
		location: "Jamshedpur",
		spouseCovered: "YES",
		spouseName: "Meena Sharma",
		premiumAmount: "12000",
		spousePremiumAmount: "9000",
	},
	{
		ticketNumber: "RE10373",
		employeeName: "Priya Mehta",
		email: "priya.mehta@example.com",
		mobile: "8765432109",
		grade: "TM-3",
		location: "Kharagpur",
		spouseCovered: "NO",
		spouseName: "",
		premiumAmount: "8000",
		spousePremiumAmount: "",
	},
];

/** Visual hint of the template layout, shown on the Bulk import tab. */
export default function EnrollmentExcelPreview() {
	return (
		<div className="overflow-hidden rounded-md border border-zinc-300 bg-white">
			<div className="flex min-h-9 items-center bg-[#1d6f42] px-3">
				<span className="text-xs font-medium text-white">
					medical-retiree-list-template.xlsx
				</span>
			</div>

			<div className="overflow-x-auto">
				<table className="w-full min-w-[1000px] border-collapse text-xs">
					<thead>
						<tr className="bg-zinc-100 text-zinc-500">
							<th className="w-10 border border-zinc-200 px-2 py-1" />
							{ENROLLMENT_IMPORT_COLUMNS.map((column, index) => (
								<th key={column} className="border border-zinc-200 px-3 py-1 font-medium">
									{String.fromCharCode(65 + index)}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						<tr>
							<td className="border border-zinc-200 bg-zinc-100 px-2 py-2 text-center text-zinc-500">
								1
							</td>
							{ENROLLMENT_IMPORT_COLUMNS.map((column) => (
								<td
									key={column}
									className={`whitespace-nowrap border border-zinc-300 px-3 py-2 font-semibold ${
										REQUIRED.has(column)
											? "bg-green-100 text-green-900"
											: "bg-zinc-50 text-zinc-700"
									}`}
								>
									{column}
									{REQUIRED.has(column) ? (
										<span className="ml-0.5 text-red-500">*</span>
									) : null}
								</td>
							))}
						</tr>
						{EXAMPLE_ROWS.map((row, rowIndex) => (
							<tr key={row.ticketNumber}>
								<td className="border border-zinc-200 bg-zinc-100 px-2 py-2 text-center text-zinc-500">
									{rowIndex + 2}
								</td>
								{ENROLLMENT_IMPORT_COLUMNS.map((column) => (
									<td
										key={column}
										className="whitespace-nowrap border border-zinc-300 bg-white px-3 py-2 text-zinc-700"
									>
										{row[column]}
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>

			<div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-zinc-200 px-3 py-2 text-[11px] text-zinc-500">
				<span className="inline-flex items-center gap-1.5">
					<span className="h-3 w-3 rounded-sm bg-green-100" />
					Required
				</span>
				<span>Other columns are optional · email and mobile are needed to initiate a claim</span>
				<span>spouseCovered: YES / NO · mobile: 10 digits starting 6-9</span>
				<span className="ml-auto">Row 1 must remain the header row</span>
			</div>
		</div>
	);
}
