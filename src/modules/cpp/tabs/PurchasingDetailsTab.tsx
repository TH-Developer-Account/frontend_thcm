// tabs/PurchasingDetailsTab.tsx — wizard step 2.
// Suppliers, the parts pricing details (part info) and the approval values.
//
// Approval values are picked as RANGES from the approval matrix (utils/cpp.bands.ts):
//   - "Highest value per part" (sheets 1, 5) or "Highest price variation %" (sheet 2)
//   - the amount range: annualised value / annualised impact / actual impact
// The amount ranges depend on the part / % range on sheets 1, 2 and 5, so that
// dropdown opens once the first one is picked. The backend routes on these ranges.
// Requests saved before the ranges existed still show their typed numbers in view mode.
// Plain content: the parent card in CppRequestCreatePage provides the surface.
import { useEffect, useMemo, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Download } from "lucide-react";

import Button from "../../../components/common/Button";
import type { FileUploadValue } from "../../../components/ui/FileUpload/fileUpload.types";
import PartSummaryModal from "../components/PartSummaryModal";
import {
	FieldAnchor,
	RhfAmountInput,
	RhfInput,
	RhfSelect,
	useCppReadOnly,
	useFieldError,
} from "../components/CppFields";
import type { CppFormValues } from "../types/cpp.types";
import { partBandOptions } from "../utils/cpp.bands";
import {
	CPP_AMOUNT_BASIS_LABELS,
	CPP_PART_BASIS_LABELS,
} from "../utils/cpp.constants";
import { canDownload, downloadCppFile } from "../utils/cpp.files";
import { RECOMMENDED_CODE_REQUIRED } from "../utils/cpp.schema";
import { getCondition } from "../utils/cpp.utils";

type SupplierKey = keyof CppFormValues["suppliers"];

const SUPPLIERS: { key: SupplierKey; title: string }[] = [
	{ key: "existing", title: "Existing supplier" },
	{ key: "other", title: "Other supplier" },
	{ key: "recommended", title: "Recommended supplier" },
];

const SupplierBlock = ({
	keyName,
	title,
}: {
	keyName: SupplierKey;
	title: string;
}) => {
	const base = `suppliers.${keyName}` as const;

	return (
		<div className="rounded-md border border-slate-200 p-3">
			<div className="mb-2 text-xs font-semibold text-slate-700">{title}</div>
			<div className="grid gap-2">
				{/* Plain input for now — swap for BusinessPartnerAsyncSelect later. */}
				<RhfInput
					name={`${base}.name`}
					label="Supplier name"
					placeholder="Enter supplier name"
					required={keyName === "recommended"}
				/>
				<RhfInput
					name={`${base}.code`}
					label="Vendor code"
					placeholder="e.g. V-000000"
					required={keyName === "recommended" && RECOMMENDED_CODE_REQUIRED}
				/>
			</div>
		</div>
	);
};

/* ----------------------------- approval ranges ----------------------------- */

/** View mode of a request saved before the ranges existed: its typed numbers. */
const LegacyApprovalValues = () => {
	const { control } = useFormContext<CppFormValues>();
	const conditionCode = useWatch({ control, name: "condition" });
	const condition = getCondition(conditionCode);
	if (!condition) return null;

	return (
		<div className="grid gap-4 sm:grid-cols-2">
			{condition.partBasis === "PART_VALUE" ? (
				<RhfAmountInput
					name="approvalValues.partValue"
					label={CPP_PART_BASIS_LABELS.PART_VALUE}
					disabled
				/>
			) : null}
			{condition.partBasis === "VARIATION_PCT" ? (
				<RhfInput
					name="approvalValues.variationPct"
					label={CPP_PART_BASIS_LABELS.VARIATION_PCT}
					disabled
				/>
			) : null}
			<RhfAmountInput
				name="approvalValues.amount"
				label={CPP_AMOUNT_BASIS_LABELS[condition.amountBasis]}
				disabled
			/>
		</div>
	);
};

const ApprovalValuesFields = () => {
	const { control, setValue } = useFormContext<CppFormValues>();
	const readOnly = useCppReadOnly();
	const [conditionCode, category, plant, approval] = useWatch({
		control,
		name: ["condition", "category", "plant", "approvalValues"],
	});
	const partBand = approval?.partBand ?? "";
	const condition = getCondition(conditionCode);

	const partOptions = useMemo(
		() => partBandOptions(conditionCode, category, plant),
		[conditionCode, category, plant],
	);

	// Keep the part range valid when the condition or plant changes, so a stale range never
	// routes. View mode never rewrites.
	useEffect(() => {
		if (readOnly) return;
		if (partBand && !partOptions.some((o) => o.value === partBand))
			setValue("approvalValues.partBand", "", {
				shouldDirty: true,
				shouldValidate: false,
			});
	}, [partBand, partOptions, readOnly, setValue]);

	if (!condition)
		return (
			<p className="text-sm text-slate-500">
				Select a condition in Basic details to see the values needed.
			</p>
		);

	// A request saved with the typed part value / variation (before the part ranges).
	const legacy =
		readOnly && Boolean(approval?.partValue || approval?.variationPct);
	if (legacy) return <LegacyApprovalValues />;

	const needsPart = partOptions.length > 0;

	return (
		<div className="grid gap-4 sm:grid-cols-2">
			{needsPart && condition.partBasis ? (
				<RhfSelect
					name="approvalValues.partBand"
					label={CPP_PART_BASIS_LABELS[condition.partBasis]}
					required
					placeholder="Select range"
					options={partOptions}
				/>
			) : null}
			{/* The annualised value is typed; the approval route is worked out from it and the part range. */}
			<RhfAmountInput
				name="approvalValues.amount"
				label={CPP_AMOUNT_BASIS_LABELS[condition.amountBasis]}
				required
				placeholder="Enter the annualised value"
			/>
		</div>
	);
};

/* ---------------------------- parts pricing details --------------------------------- */

/** Part Pricing Details: status, download, and the format / upload modal. */
const PartSummaryField = () => {
	const { control } = useFormContext<CppFormValues>();
	const readOnly = useCppReadOnly();
	const [open, setOpen] = useState(false);
	const file = useWatch({ control, name: "attachments.partSummary" }) as
		| (FileUploadValue & { partRowCount?: number })
		| null
		| undefined;
	const error = useFieldError("attachments.partSummary");

	const status = file
		? `${file.name}${
				!file.isLocal && typeof file.partRowCount === "number"
					? ` · ${file.partRowCount} part row${file.partRowCount === 1 ? "" : "s"}`
					: file.isLocal
						? " · rows are read when you save"
						: ""
			}`
		: readOnly
			? "Not uploaded"
			: "Not uploaded yet. This field is mandatory.";

	return (
		<FieldAnchor name="attachments.partSummary">
			<div
				className={`flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between ${
					error && !readOnly ? "border-red-400" : "border-slate-200"
				}`}
			>
				<div className="flex min-w-0 flex-col gap-0.5">
					<span className="text-sm font-semibold text-slate-900">
						Part Pricing Details
						{readOnly ? null : <span className="form-required"> *</span>}
					</span>
					<span className="break-all text-xs text-slate-500">{status}</span>
					{error && !readOnly ? (
						<span className="form-error-text" role="alert">
							{error}
						</span>
					) : null}
				</div>
				<div className="flex flex-wrap gap-2">
					{file && !file.isLocal && canDownload(file) ? (
						<Button
							type="button"
							text="Download"
							Icon={Download}
							size="sm"
							appearance="standard"
							variant="outline"
							onClick={() =>
								void downloadCppFile({ name: file.name, url: file.url })
							}
						/>
					) : null}
					<Button
						type="button"
						text={readOnly ? "View format" : "Parts pricing details"}
						size="sm"
						appearance="standard"
						variant="outline"
						onClick={() => setOpen(true)}
					/>
				</div>
				<PartSummaryModal open={open} onClose={() => setOpen(false)} />
			</div>
		</FieldAnchor>
	);
};

const PurchasingDetailsTab = () => (
	<div className="flex flex-col gap-4">
		<div className="grid gap-3 lg:grid-cols-3">
			{SUPPLIERS.map((s) => (
				<SupplierBlock key={s.key} keyName={s.key} title={s.title} />
			))}
		</div>

		<PartSummaryField />

		<ApprovalValuesFields />
	</div>
);

export default PurchasingDetailsTab;
