import { Alert } from "../../../components/common/Alert";
import { CheckCircle2 } from "lucide-react";

import type { ParsedEnrollmentFile } from "../types/medicalEnrollment.types";

type Props = {
	parsedFile: ParsedEnrollmentFile | null;
	isParsing?: boolean;
};

const MAX_PREVIEW_ROWS = 200;

/** Browser-side result for the selected file; rows with errors come first. */
export default function EnrollmentImportPreviewTable({
	parsedFile,
	isParsing,
}: Props) {
	if (isParsing) {
		return (
			<p className="text-sm text-zinc-600" role="status">
				Checking the file…
			</p>
		);
	}
	if (!parsedFile || parsedFile.fileErrors.length) return null;

	const rows = [...parsedFile.rows]
		.sort((a, b) => Number(a.isValid) - Number(b.isValid) || a.row - b.row)
		.slice(0, MAX_PREVIEW_ROWS);

	return (
		<section className="flex flex-col gap-2" aria-live="polite">
			<div className="flex flex-wrap items-center gap-3 text-sm">
				<span className="inline-flex items-center gap-1 text-green-700">
					<CheckCircle2 aria-hidden="true" size={16} />
					{parsedFile.validCount} ready
				</span>
				{parsedFile.invalidCount ? (
					<Alert
						type="banner"
						variant="warning"
						title={`${parsedFile.invalidCount} with errors`}
						description="These rows will be skipped."
					/>
				) : null}
			</div>

			<div className="max-h-72 overflow-auto rounded-md border border-zinc-200">
				<table className="w-full min-w-[760px] border-collapse text-xs">
					<thead className="sticky top-0 bg-zinc-100 text-left text-zinc-600">
						<tr>
							<th className="px-2 py-1.5 font-medium">Row</th>
							<th className="px-2 py-1.5 font-medium">Ticket</th>
							<th className="px-2 py-1.5 font-medium">Name</th>
							<th className="px-2 py-1.5 font-medium">Email</th>
							<th className="px-2 py-1.5 font-medium">Mobile</th>
							{/* <th className="px-2 py-1.5 font-medium">Spouse</th> */}
							<th className="px-2 py-1.5 font-medium">Check</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((row) => (
							<tr
								key={row.row}
								className={
									row.isValid
										? "border-t border-zinc-100"
										: "border-t border-red-100 bg-red-50"
								}
							>
								<td className="px-2 py-1.5 text-zinc-500">{row.row}</td>
								<td className="px-2 py-1.5">{row.values.ticketNumber || "—"}</td>
								<td className="px-2 py-1.5">{row.values.employeeName || "—"}</td>
								<td className="px-2 py-1.5">{row.values.email || "—"}</td>
								<td className="px-2 py-1.5">{row.values.mobile || "—"}</td>
								{/* <td className="px-2 py-1.5">{row.values.spouseCovered || "—"}</td> */}
								<td className="px-2 py-1.5">
									{row.isValid ? (
										<span className="text-green-700">
											Ready
											{row.warnings.length ? (
												<span className="block text-[11px] text-amber-700">
													{row.warnings.join(" ")}
												</span>
											) : null}
										</span>
									) : (
										<span className="text-red-700">
											{Object.values(row.errors).join(". ")}
										</span>
									)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			{parsedFile.rows.length > MAX_PREVIEW_ROWS ? (
				<p className="text-xs text-zinc-500">
					Showing the first {MAX_PREVIEW_ROWS} of {parsedFile.rows.length} rows.
				</p>
			) : null}
		</section>
	);
}
