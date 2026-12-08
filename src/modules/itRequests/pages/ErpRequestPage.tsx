// ERP User request (EBA-F-001). Replaces the Fiori "Create ERP User" and
// "Maintain ERP User" forms: same fields, with a request type to tell them
// apart.
import { useFormContext, useWatch } from "react-hook-form";

import FormSection from "../components/FormSection";
import ItRequestFormLayout from "../components/ItRequestFormLayout";
import {
	ItInput,
	ItMultiSelect,
	ItRadio,
	ItTextarea,
} from "../components/ItRequestFields";
import { useErpForm } from "../hooks/useErpForm";
import {
	ERP_NAME_FOR_OPTIONS,
	ERP_REQUEST_TYPE_OPTIONS,
	ERP_SUMMARY_FIELDS,
	ERP_SYSTEM_OPTIONS,
} from "../utils/erp.schema";

/** Shown only when changing an existing user. */
const ExistingUserField = () => {
	const { control } = useFormContext();
	const requestType = useWatch({ control, name: "requestType" });
	if (requestType !== "MAINTAIN") return null;

	return (
		<div className="it-request-grid-2">
			<ItInput
				name="existingUserId"
				label="Existing SAP user ID"
				placeholder="As shown in SAP"
				autoCapitalize="characters"
				required
			/>
		</div>
	);
};

const ErpRequestPage = () => {
	const controller = useErpForm();

	return (
		<ItRequestFormLayout
			title="ERP user request"
			subtitle="Create a new SAP user or change an existing user's access."
			formCode="EBA-F-001"
			breadcrumbLabel="ERP User"
			summaryFields={ERP_SUMMARY_FIELDS}
			controller={controller}
		>
			<FormSection
				title="User and systems"
				subtitle="Which SAP systems and environments the user needs."
			>
				<ItRadio
					name="requestType"
					groupLabel="Request type"
					options={ERP_REQUEST_TYPE_OPTIONS}
					required
				/>
				<ExistingUserField />
				<div className="it-request-grid-2">
					<ItMultiSelect
						name="systems"
						label="Systems"
						options={ERP_SYSTEM_OPTIONS}
						placeholder="Select systems"
					/>
					<ItMultiSelect
						name="nameFor"
						label="Name for"
						options={ERP_NAME_FOR_OPTIONS}
						placeholder="Select environments"
					/>
					<ItInput
						name="purchaseOrg"
						label="Purchase org"
						helperText="Only needed for purchasing roles"
						isTooltip={false}
						optional
					/>
				</div>
			</FormSection>

			<FormSection
				title="Authorisations"
				subtitle="Approvers check these against Segregation of Duties, so be specific."
			>
				<ItTextarea
					name="profileTransaction"
					label="Profile / transaction"
					placeholder="Roles, profiles or transaction codes needed, e.g. ME21N, MIGO"
					rows={3}
					maxLength={2000}
					required
				/>
				<ItTextarea
					name="activityDescription"
					label="Activity description"
					placeholder="What the user will do with this access"
					rows={3}
					maxLength={2000}
					required
				/>
			</FormSection>
		</ItRequestFormLayout>
	);
};

export default ErpRequestPage;
