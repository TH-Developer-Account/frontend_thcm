// tabs/AttachmentsTab.tsx — wizard step 7 (Attachments), and the Attachments tab of the view page.
// Edit: the Mandatory Check List (Yes / No / N/A per item), then three multi-file areas:
//   - Mandatory check list documents (one area for all checklist items)
//   - Other documents
//   - Mail communications (internal, not printed, not sent to TCS)
// Every file carries a label (its caption), saved with the file.
// View: one table of the parts pricing details, the purchasing Excel, every checklist answer and
// every labelled file, with View (modal) and Download. The parts pricing details is uploaded from
// Purchasing details, not here.
// Each answer and upload area sits in a FieldAnchor, so a failed check focuses that area.
// Plain content: the parent card provides the surface.
import { useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Download, Eye } from "lucide-react";

import Button from "../../../components/common/Button";
import { Modal } from "../../../components/common/Modal";
import { FileUploadField } from "../../../components/ui/FileUpload/FileUploadField";
import type { FileUploadValue } from "../../../components/ui/FileUpload/fileUpload.types";
import SimpleViewTable from "../../../components/ui/tables/SimpleViewTable";
import CppSection from "../components/CppSection";
import {
	FieldAnchor,
	useCppReadOnly,
	useFieldError,
} from "../components/CppFields";
import { downloadCppFile } from "../utils/cpp.files";
import type {
	CppChecklistValue,
	CppDocBucket,
	CppFormValues,
} from "../types/cpp.types";
import {
	CPP_CHECKLIST,
	CPP_DOC_AREAS,
	CPP_MAX_DOCS_PER_BUCKET,
} from "../utils/cpp.utils";

const CHECK_ANSWERS: Exclude<CppChecklistValue, "">[] = ["Yes", "No", "NA"];

/** The stored answer is "NA"; the screen says "N/A". */
const ANSWER_TEXT: Record<Exclude<CppChecklistValue, "">, string> = {
	Yes: "Yes",
	No: "No",
	NA: "N/A",
};

const answerText = (value?: string): string =>
	value && value in ANSWER_TEXT
		? ANSWER_TEXT[value as Exclude<CppChecklistValue, "">]
		: "—";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
	day: "2-digit",
	month: "short",
	year: "numeric",
});

const formatDate = (value?: string): string => {
	if (!value) return "--";
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? "--" : dateFormatter.format(date);
};

const extensionOf = (name: string): string =>
	name.split(".").pop()?.toLowerCase() ?? "";

const isImage = (file: FileUploadValue): boolean =>
	file.type.startsWith("image/") ||
	["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(extensionOf(file.name));

const isPdf = (file: FileUploadValue): boolean =>
	file.type === "application/pdf" || extensionOf(file.name) === "pdf";

/** Yes / No / N/A toggles for one Mandatory Check List item. */
const ChecklistAnswer = ({
	itemKey,
	label,
}: {
	itemKey: string;
	label: string;
}) => {
	const { control } = useFormContext<CppFormValues>();
	const error = useFieldError(`other.checklist.${itemKey}`);

	return (
		<Controller
			name={`other.checklist.${itemKey}`}
			control={control}
			render={({ field }) => (
				<div className="flex flex-col gap-1">
					<div
						role="group"
						aria-label={`${label} answer`}
						className="flex flex-wrap gap-2 self-center"
					>
						{CHECK_ANSWERS.map((answer) => (
							<Button
								key={answer}
								type="button"
								text={ANSWER_TEXT[answer]}
								size="sm"
								appearance="toggle"
								active={field.value === answer}
								onClick={() => field.onChange(answer)}
							/>
						))}
					</div>
					{error ? (
						<p className="form-error-text" role="alert">
							{error}
						</p>
					) : null}
				</div>
			)}
		/>
	);
};

/**
 * One multi-file area. Each file has a label (the caption), which is required.
 * The value is the list of files in that area, in the order they were added.
 */
const DocumentArea = ({ bucket }: { bucket: CppDocBucket }) => {
	const { control } = useFormContext<CppFormValues>();

	return (
		<Controller
			name={`documents.${bucket}`}
			control={control}
			render={({ field, fieldState }) => (
				<FileUploadField
					multiple
					kind={bucket === "mailCommunication" ? "cppMail" : "cppDocument"}
					value={(field.value ?? []) as FileUploadValue[]}
					onChange={(files) => field.onChange(files)}
					description="PDF, image, Word or Excel, up to 10 MB each. Give each file a label."
					enableCaption
					captionForAllFiles
					captionRequired
					captionLabel="Label"
					captionPlaceholder="For example: ZBC calculation for part 1234"
					maxFiles={CPP_MAX_DOCS_PER_BUCKET}
					error={fieldState.error?.message}
				/>
			)}
		/>
	);
};

type ViewRow = {
	key: string;
	label: string;
	answer: string;
	file: FileUploadValue | null;
};

const AttachmentsTab = () => {
	const { control } = useFormContext<CppFormValues>();
	const readOnly = useCppReadOnly();
	const attachments = useWatch({ control, name: "attachments" }) as
		| Record<string, FileUploadValue | null>
		| undefined;
	const documents = useWatch({ control, name: "documents" }) as
		| CppFormValues["documents"]
		| undefined;
	const purchasingFile = useWatch({ control, name: "purchasingFile" }) as
		| FileUploadValue
		| null
		| undefined;
	const checklist = useWatch({ control, name: "other.checklist" }) as
		| Record<string, string>
		| undefined;
	const [previewFile, setPreviewFile] = useState<FileUploadValue | null>(null);

	if (readOnly) {
		const docRows: ViewRow[] = CPP_DOC_AREAS.flatMap((area) =>
			(documents?.[area.key] ?? []).map((file) => ({
				key: `${area.key}:${file.id ?? file.name}`,
				label: `${area.title}: ${file.caption?.trim() || file.name}`,
				answer: "—",
				file,
			})),
		);
		const rows: ViewRow[] = [
			{
				key: "partSummary",
				label: "Part Pricing Details",
				answer: "—",
				file: attachments?.partSummary ?? null,
			},
			...(purchasingFile
				? [
						{
							key: "purchasingFile",
							label: "Purchasing details Excel",
							answer: "—",
							file: purchasingFile,
						},
					]
				: []),
			...CPP_CHECKLIST.map((item) => ({
				key: `check:${item.key}`,
				label: `Check list: ${item.label}`,
				answer: answerText(checklist?.[item.key]),
				file: null,
			})),
			...docRows,
		];

		return (
			<>
				<SimpleViewTable<ViewRow>
					ariaLabel="CPP attachments"
					data={rows}
					getRowId={(row) => row.key}
					defaultColumnMinWidth={64}
					columns={[
						{
							key: "item",
							header: "Item",
							widthUnits: 3,
							minWidth: 160,
							render: (row) => row.label,
						},
						{
							key: "answer",
							header: "Answer",
							widthUnits: 1,
							minWidth: 72,
							render: (row) => row.answer,
						},
						{
							key: "fileName",
							header: "File name",
							widthUnits: 3,
							minWidth: 160,
							render: (row) =>
								row.file ? (
									<span className="break-all">{row.file.name}</span>
								) : (
									"—"
								),
						},
						{
							key: "uploadedAt",
							header: "Uploaded on",
							widthUnits: 2,
							minWidth: 110,
							render: (row) => formatDate(row.file?.uploadedAt),
						},
					]}
					actions={[
						{
							icon: Eye,
							label: "View",
							onClick: (row) => {
								if (row.file) setPreviewFile(row.file);
							},
							disabled: (row) => !row.file?.url,
						},
						{
							icon: Download,
							label: "Download",
							onClick: (row) => {
								if (row.file)
									void downloadCppFile({
										name: row.file.name,
										url: row.file.url,
									});
							},
							disabled: (row) => !row.file?.url,
						},
					]}
					emptyTitle="No attachments"
					emptyDescription="No attachments were uploaded."
				/>

				<Modal
					open={previewFile !== null}
					title={previewFile?.name ?? "File preview"}
					size="xl"
					onClose={() => setPreviewFile(null)}
					ariaLabel="File preview"
				>
					{previewFile?.url ? (
						<div className="flex max-h-[70vh] flex-col items-center justify-center overflow-auto">
							{isImage(previewFile) ? (
								<img
									src={previewFile.url}
									alt={previewFile.caption?.trim() || previewFile.name}
									className="max-h-full max-w-full object-contain"
								/>
							) : isPdf(previewFile) ? (
								<iframe
									src={previewFile.url}
									title={previewFile.name}
									className="h-[70vh] w-full"
								/>
							) : (
								<p className="py-10 text-center">
									This file type cannot be previewed in the browser.
								</p>
							)}
							<a
								href={previewFile.url}
								target="_blank"
								rel="noopener noreferrer"
								className="mt-3 text-brand underline-offset-2 hover:underline"
							>
								Open file in new tab
							</a>
						</div>
					) : null}
				</Modal>
			</>
		);
	}

	return (
		<div className="flex flex-col gap-4">
			<CppSection
				title="Mandatory check list"
				subtitle="Answer every item with Yes, No or N/A. Attach the files behind the Yes answers in the first document area below. This field is mandatory."
			>
				<div className="flex flex-col divide-y divide-slate-200 rounded-md border border-slate-200">
					<div className="hidden gap-3 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 lg:grid lg:grid-cols-[minmax(0,1fr)_auto]">
						<span>Item</span>
						<span>Answer</span>
					</div>
					{CPP_CHECKLIST.map((item, index) => (
						<div
							key={item.key}
							className="grid gap-2 px-3 py-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start"
						>
							<div className="text-sm font-medium text-slate-900">
								<span className="text-slate-500">{index + 1}. </span>
								{item.label}
								<span className="form-required"> *</span>
							</div>
							<FieldAnchor name={`other.checklist.${item.key}`}>
								<ChecklistAnswer itemKey={item.key} label={item.label} />
							</FieldAnchor>
						</div>
					))}
				</div>
			</CppSection>

			{CPP_DOC_AREAS.map((area) => (
				<CppSection key={area.key} title={area.title} subtitle={area.hint}>
					<FieldAnchor name={`documents.${area.key}`}>
						<DocumentArea bucket={area.key} />
					</FieldAnchor>
				</CppSection>
			))}
		</div>
	);
};

export default AttachmentsTab;
