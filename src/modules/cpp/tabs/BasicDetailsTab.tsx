// tabs/BasicDetailsTab.tsx — wizard step 1.
// One grid holds every input, in this order:
//   category · plant · conditions · reason · initiation date
//   commodity effect · material type · models
//   price type · pricing condition
//   justification (full width)
// These decide which approval workflow runs, so they come first.
// Applicable plants are NOT picked here: they are the rows ticked in the
// Master data step (see workflowPlantsOf in helpers/cpp.mapper.ts).
// Plain content: the parent card in CppRequestCreatePage provides the surface.
// Every control goes through the read-only-aware wrappers in CppFields, so on
// the view page (CppReadOnlyProvider) nothing here stays editable.
// The effects below keep the form consistent while a request is being edited;
// they never run in view mode, which must not rewrite a saved request.
import { useEffect, useMemo } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import TextareaInput from "../../../components/forms/TextareaInput";
import {
	FieldAnchor,
	RhfCheckGroup,
	RhfInput,
	RhfMultiSelect,
	RhfSelect,
	toOptions,
	useCppReadOnly,
} from "../components/CppFields";
import type { CppFormValues } from "../types/cpp.types";
import {
	CPP_CATEGORY_OPTIONS,
	CPP_PLANT_OPTIONS,
	CPP_PRICE_TYPE_OPTIONS,
} from "../utils/cpp.constants";
import {
	CPP_EFFECTS,
	CPP_PRICING_CONDITIONS,
	CPP_REASONS,
	MIN_JUSTIFICATION,
	NEW_PART_REASON,
	getConditionGroup,
	getConditionOptions,
	getModelOptions,
	isConditionAllowed,
} from "../utils/cpp.utils";

const MATERIAL_TYPE_OPTIONS = toOptions(["Direct", "Indirect"]);

const JustificationField = () => {
	const { control } = useFormContext<CppFormValues>();
	const readOnly = useCppReadOnly();
	const value = useWatch({ control, name: "justification" }) ?? "";

	if (readOnly) {
		return (
			<div className="form-field col-span-full">
				<span className="form-label">
					Justification for this price change
					<span className="form-required"> *</span>
				</span>
				<div className="mt-1 min-h-[12rem] whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
					{value || "—"}
				</div>
			</div>
		);
	}

	return (
		<div className="col-span-full">
			<FieldAnchor name="justification">
				<Controller
					name="justification"
					control={control}
					render={({ field, fieldState }) => (
						<TextareaInput
							{...field}
							label="Justification for this price change"
							required
							rows={10}
							maxLength={2000}
							placeholder={`Explain the reason, negotiation outcome and why the recommended supplier was chosen (min. ${MIN_JUSTIFICATION} characters)`}
							error={fieldState.error?.message}
							helperText={`${field.value.trim().length} / ${MIN_JUSTIFICATION} min`}
							isTooltip={false}
						/>
					)}
				/>
			</FieldAnchor>
		</div>
	);
};

const BasicDetailsFields = () => {
	const { control, setValue, getValues } = useFormContext<CppFormValues>();
	const readOnly = useCppReadOnly();
	const category = useWatch({ control, name: "category" });
	const reason = useWatch({ control, name: "reason" });
	const materialType = useWatch({ control, name: "materialType" });
	const conditionOptions = useMemo(
		() => getConditionOptions(category),
		[category],
	);
	const isNewPart = reason === NEW_PART_REASON;

	// Category drives material type, and limits which conditions can be picked.
	useEffect(() => {
		if (!category || readOnly) return;
		setValue(
			"materialType",
			getConditionGroup(category) === "INDIRECT" ? "Indirect" : "Direct",
			{ shouldDirty: true },
		);
		const condition = getValues("condition");
		if (condition && !isConditionAllowed(condition, category)) {
			setValue("condition", "", { shouldDirty: true });
		}
		// Steel has a single scenario, so there is nothing to choose.
		if (category === "STEEL") {
			setValue("condition", "STEEL_COMMODITY", { shouldDirty: true });
		}
	}, [category, getValues, readOnly, setValue]);

	// Effect (Q/C/D) applies to existing materials only.
	useEffect(() => {
		if (isNewPart && !readOnly) setValue("effects", []);
	}, [isNewPart, readOnly, setValue]);

	return (
		<div
			className={`grid gap-4 pb-4 sm:grid-cols-2 ${readOnly ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}
		>
			<RhfSelect
				name="category"
				label="Category"
				required
				placeholder="Select category"
				options={CPP_CATEGORY_OPTIONS}
			/>

			<RhfSelect
				name="condition"
				label="Conditions"
				required
				placeholder={category ? "Select condition" : "Select category first"}
				isDisabled={!category}
				options={conditionOptions}
			/>
			<RhfSelect
				name="reason"
				label="Reason for price update"
				required
				placeholder="Select reason"
				options={toOptions(CPP_REASONS)}
			/>
			<RhfInput
				name="initiationDate"
				label="CPP initiation date"
				type="date"
				disabled
			/>

			<RhfCheckGroup
				name="effects"
				label="Commodity price adjustment – effect on"
				options={CPP_EFFECTS}
				disabled={isNewPart}
			/>
			{isNewPart ? (
				<p className="form-helper-text">
					Effect applies to existing materials only.
				</p>
			) : null}
			<RhfSelect
				name="plant"
				label="Plant"
				required
				placeholder="Select plant"
				options={CPP_PLANT_OPTIONS}
			/>
			<RhfSelect
				name="materialType"
				label="Material type"
				required
				placeholder="Select material type"
				options={MATERIAL_TYPE_OPTIONS}
			/>
			<RhfMultiSelect
				name="workflow.models"
				label="Models"
				required
				placeholder="Select models"
				options={toOptions(getModelOptions(materialType))}
			/>

			<RhfSelect
				name="priceType"
				label="Price type"
				required
				placeholder="Select price type"
				options={CPP_PRICE_TYPE_OPTIONS}
			/>
			<RhfSelect
				name="workflow.pricingCondition"
				label="Pricing condition"
				required
				placeholder="Select pricing condition"
				options={CPP_PRICING_CONDITIONS}
			/>

			<JustificationField />
		</div>
	);
};

const BasicDetailsTab = () => (
	<div className="flex flex-col gap-4">
		<BasicDetailsFields />
	</div>
);

export default BasicDetailsTab;
