import { useState } from "react";
import { Download, RefreshCcw, Upload, UserPlus } from "lucide-react";

import { Alert } from "../../../components/common/Alert";
import Button from "../../../components/common/Button";
import Card from "../../../components/common/Card";
import TabsBar from "../../../components/common/TabsBar";
import { FileUploadField } from "../../../components/ui/FileUpload/FileUploadField";

import EnrollmentExcelPreview from "./EnrollmentExcelPreview";
import EnrollmentFields from "./EnrollmentFields";
import EnrollmentImportPreviewTable from "./EnrollmentImportPreviewTable";
import {
	EMPTY_ENROLLMENT_FORM,
	useEnrollmentSave,
	useEnrollmentUpload,
	validateEnrollmentForm,
} from "../hooks/useMedicalEnrollment";
import type {
	EnrollmentFormErrors,
	EnrollmentFormValues,
} from "../types/medicalEnrollment.types";

type ImportTab = "single" | "bulk";

const TABS: ReadonlyArray<{ value: ImportTab; label: string }> = [
	{ value: "single", label: "Single retiree" },
	{ value: "bulk", label: "Bulk import" },
];

const handleDownloadTemplate = (): void => {
	void import("../helpers/generateEnrollmentTemplate").then((module) =>
		module.downloadEnrollmentTemplate(),
	);
};

type Props = {
	financialYear: number | null;
};

/**
 * Adds retirees to the list for the chosen financial year: one at a time, or
 * from the yearly Excel file. Nothing is emailed here; claims are started
 * from the list below.
 */
export default function EnrollmentImportCard({ financialYear }: Props) {
	const [tab, setTab] = useState<ImportTab>("single");

	// Single
	const [values, setValues] = useState<EnrollmentFormValues>(
		EMPTY_ENROLLMENT_FORM,
	);
	const [errors, setErrors] = useState<EnrollmentFormErrors>({});
	const { save, isSaving } = useEnrollmentSave({
		financialYear,
		editing: null,
		onSaved: () => {
			setValues(EMPTY_ENROLLMENT_FORM);
			setErrors({});
		},
	});

	// Bulk
	const upload = useEnrollmentUpload(financialYear);
	const { parsed, result } = upload;
	const rejected =
		result?.results.filter((item) => item.status === "rejected") ?? [];

	const isBusy = isSaving || upload.isUploading;

	const onChange: React.ComponentProps<typeof EnrollmentFields>["onChange"] = (
		field,
		value,
	) => {
		setValues((current) => ({ ...current, [field]: value }));
		setErrors((current) => {
			if (!current[field]) return current;
			const next = { ...current };
			delete next[field];
			return next;
		});
	};

	const submitSingle = async () => {
		const found = validateEnrollmentForm(values, "create");
		setErrors(found);
		if (Object.keys(found).length > 0) return;
		try {
			await save(values);
		} catch {
			/* toasted by the hook */
		}
	};

	const isDirty =
		JSON.stringify(values) !== JSON.stringify(EMPTY_ENROLLMENT_FORM);

	return (
		<Card
			title={
				<TabsBar<ImportTab>
					items={TABS}
					variant="soft"
					active={tab}
					ariaLabel="How to add retirees"
					className="mb-4"
					// TabsBar has no disabled state: ignore switches while a request runs.
					onChange={(next) => {
						if (!isBusy) setTab(next);
					}}
				/>
			}
			footer={
				<div className="bottom-buttons-bar-between">
					<span className="text-xs text-zinc-500">
						Saves the list only. Nobody is emailed until you initiate their
						claim. All fields marked required must be filled.
					</span>
					<div className="bottom-buttons-bar-between">
						{tab === "single" ? (
							<>
								<Button
									type="button"
									text="Reset"
									Icon={RefreshCcw}
									iconPosition="left"
									size="sm"
									appearance="standard"
									variant="outline"
									disabled={isBusy || !isDirty}
									onClick={() => {
										setValues(EMPTY_ENROLLMENT_FORM);
										setErrors({});
									}}
								/>
								<Button
									type="button"
									text={isSaving ? "Adding..." : "Add retiree"}
									Icon={UserPlus}
									iconPosition="left"
									size="sm"
									appearance="standard"
									variant="brand"
									disabled={isBusy || financialYear === null}
									onClick={() => void submitSingle()}
								/>
							</>
						) : (
							<>
								<Button
									type="button"
									text="Reset"
									Icon={RefreshCcw}
									iconPosition="left"
									size="sm"
									appearance="standard"
									variant="outline"
									disabled={isBusy || (!upload.fileValue && !result)}
									onClick={upload.reset}
								/>
								{!result ? (
									<Button
										type="button"
										text={
											upload.isUploading
												? "Uploading..."
												: upload.isParsing
													? "Checking file..."
													: parsed && parsed.validCount > 0
														? `Upload ${parsed.validCount} retiree${parsed.validCount === 1 ? "" : "s"}`
														: "Upload list"
										}
										Icon={Upload}
										iconPosition="left"
										size="sm"
										appearance="standard"
										variant="brand"
										disabled={!upload.canUpload}
										onClick={() => void upload.upload()}
									/>
								) : null}
							</>
						)}
					</div>
				</div>
			}
		>
			{tab === "single" ? (
				<form
					noValidate
					className="px-2.5"
					onSubmit={(event) => {
						event.preventDefault();
						void submitSingle();
					}}
				>
					<EnrollmentFields
						values={values}
						errors={errors}
						onChange={onChange}
						disabled={isSaving}
					/>
				</form>
			) : (
				<div className="flex flex-col gap-4 px-2.5">
					<div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
						<div className="mb-3 flex flex-wrap items-center justify-between gap-3">
							<div>
								<p className="text-xs font-medium uppercase tracking-wide text-zinc-600">
									Expected format
								</p>
								<p className="mt-1 text-xs text-zinc-500">
									Do not rename or remove any template columns.
								</p>
							</div>
							<Button
								type="button"
								onClick={handleDownloadTemplate}
								size="sm"
								appearance="standard"
								variant="outline"
								Icon={Download}
								text="Download Template"
							/>
						</div>
						<EnrollmentExcelPreview />
					</div>

					{!result ? (
						<>
							<FileUploadField
								value={upload.fileValue}
								onChange={(value) => void upload.handleFileChange(value)}
								kind="spreadsheet"
								label="Upload Excel File"
								description={`Supported formats: XLSX, XLS and CSV, up to ${upload.maxRows} rows`}
								required
								disabled={upload.isUploading}
							/>
							{parsed?.fileErrors.map((message) => (
								<Alert
									key={message}
									type="banner"
									variant="error"
									title="Problem with the file"
									description={message}
								/>
							))}
							<EnrollmentImportPreviewTable
								parsedFile={parsed}
								isParsing={upload.isParsing}
							/>
						</>
					) : (
						<section className="flex flex-col gap-3" aria-live="polite">
							<Alert
								type="banner"
								variant={result.rejected ? "warning" : "success"}
								title="List saved"
								description={`${result.created} added, ${result.updated} updated${result.rejected ? `, ${result.rejected} rejected` : ""} out of ${result.totalRows} rows.`}
							/>
							{rejected.length > 0 ? (
								<div className="max-h-64 overflow-auto rounded-md border border-red-100">
									<table className="w-full border-collapse text-xs">
										<thead className="sticky top-0 bg-red-50 text-left text-red-800">
											<tr>
												<th className="px-2 py-1.5 font-medium">Row</th>
												<th className="px-2 py-1.5 font-medium">Ticket</th>
												<th className="px-2 py-1.5 font-medium">
													Why it was rejected
												</th>
											</tr>
										</thead>
										<tbody>
											{rejected.map((item) => (
												<tr key={item.row} className="border-t border-red-100">
													<td className="px-2 py-1.5">{item.row}</td>
													<td className="px-2 py-1.5">
														{item.ticketNumber || "—"}
													</td>
													<td className="px-2 py-1.5">
														{item.errors
															.map((error) => error.message)
															.join(". ")}
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</div>
							) : null}
							<p className="text-xs text-zinc-500">
								Fix the rejected rows and upload the file again. Retirees who
								are already saved are updated, not duplicated. Press Reset to
								upload another file.
							</p>
						</section>
					)}
				</div>
			)}
		</Card>
	);
}
