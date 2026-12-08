// "Who is this request for?" — shared by the ERP, Non ERP and IMAC forms.
// Prefilled with the signed-in user. "On behalf" unlocks an employee ID
// lookup that fills the block from the user master.
import { Search } from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";

import Button from "../../../components/common/Button";
import FormInput from "../../../components/forms/FormInput";
import { EMPLOYEE_TYPE_OPTIONS } from "../utils/applicant.schema";
import type { EmployeeLookupState } from "../hooks/useApplicantPrefill";
import FormSection from "./FormSection";
import { ItCheckbox, ItInput, ItRadio, ItSelect } from "./ItRequestFields";

type ApplicantSectionProps = {
	departmentOptions: { label: string; value: string }[];
	departmentsLoading: boolean;
	lookup: EmployeeLookupState;
	onLookup: () => void;
	onToggleOnBehalf: (checked: boolean) => void;
};

const ApplicantSection = ({
	departmentOptions,
	departmentsLoading,
	lookup,
	onLookup,
	onToggleOnBehalf,
}: ApplicantSectionProps) => {
	const { control, register } = useFormContext();
	const onBehalf = useWatch({ control, name: "onBehalf" }) as boolean;
	const employeeType = useWatch({ control, name: "employeeType" }) as string;

	return (
		<FormSection
			title="Applicant details"
			subtitle="Who this request is for. Your own details are filled in; tick On behalf to raise it for someone else."
		>
			<div className="it-request-on-behalf">
				<ItCheckbox
					name="onBehalf"
					label="On behalf of someone else"
					onCheckedChange={onToggleOnBehalf}
				/>

				{onBehalf ? (
					<div className="it-request-lookup">
						<FormInput
							label="Find employee by ID"
							placeholder="e.g. 38351"
							inputMode="numeric"
							{...register("lookupEmployeeId")}
							error={lookup.status === "error" ? lookup.message : undefined}
							helperText={
								lookup.status === "found"
									? `Filled in details for ${lookup.message}`
									: "Fills the details below from the employee master"
							}
							isTooltip={false}
							onKeyDown={(event) => {
								if (event.key === "Enter") {
									event.preventDefault();
									onLookup();
								}
							}}
						/>
						<Button
							type="button"
							text="Search"
							Icon={Search}
							size="sm"
							appearance="standard"
							variant="outline"
							loading={lookup.status === "loading"}
							onClick={onLookup}
						/>
					</div>
				) : null}
			</div>

			<ItRadio
				name="employeeType"
				groupLabel="Applicant type"
				options={EMPLOYEE_TYPE_OPTIONS}
				required
			/>

			<div className="it-request-grid-3">
				<ItInput name="applicantFirstName" label="First name" required />
				<ItInput name="applicantMiddleName" label="Middle name" optional />
				<ItInput name="applicantLastName" label="Last name" required />

				<ItInput name="applicantDesignation" label="Designation" required />
				<ItInput
					name="applicantEmployeeId"
					label="Employee ID"
					required={employeeType === "EMPLOYEE"}
					optional={employeeType !== "EMPLOYEE"}
				/>
				<ItInput
					name="applicantAgencyName"
					label="Agency name"
					required={employeeType === "NON_EMPLOYEE"}
					optional={employeeType !== "NON_EMPLOYEE"}
				/>

				<ItInput name="applicantLocation" label="Location" optional />
				<ItSelect
					name="applicantDepartment"
					label="Department"
					options={departmentOptions}
					isLoading={departmentsLoading}
					placeholder="Select department"
					required
				/>
				<ItInput
					name="applicantTelOffice"
					label="Office telephone"
					inputMode="tel"
					optional
				/>

				<ItInput
					name="applicantMobileNumber"
					label="Mobile number"
					inputMode="numeric"
					maxLength={10}
					inputPrefix="+91"
					required
				/>
				<ItInput
					name="applicantEmail"
					label="Email ID"
					type="email"
					autoComplete="email"
					required
				/>
			</div>
		</FormSection>
	);
};

export default ApplicantSection;
