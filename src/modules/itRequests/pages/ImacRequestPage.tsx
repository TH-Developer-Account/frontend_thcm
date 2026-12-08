// Asset IMAC request (IMS-F-001): Install, Move, Add, Change of IT assets.
// Replaces the Fiori "Asset IMAC" form. Same fields, grouped by what the
// person is asking for, with paired fields validated together.
import { Send } from "lucide-react";
import { FormProvider, useFormState } from "react-hook-form";

import Button from "../../../components/common/Button";
import Card from "../../../components/common/Card";
import FormValidationSummary from "../../../components/forms/FormValidationSummary";
import { PageHeader } from "../../../components/ui/PageHeader";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import ApplicantSection from "../components/ApplicantSection";
import FormSection from "../components/FormSection";
import {
	ItInput,
	ItMultiSelect,
	ItRadio,
	ItSelect,
	ItTextarea,
} from "../components/ItRequestFields";
import ItPolicyNote from "../components/ItPolicyNote";
import { useImacForm } from "../hooks/useImacForm";
import {
	HARDWARE_ACTION_OPTIONS,
	IMAC_SUMMARY_FIELDS,
	INSTALLATION_OPTIONS,
	PERIPHERAL_OPTIONS,
} from "../utils/imac.schema";
import { IT_REQUEST_BASE_PATH } from "../utils/itRequest.constants";
import "../itRequests.css";

const ImacRequestPage = () => {
	const { form, applicant, submit, cancel, isSubmitting } = useImacForm();
	const { errors, submitCount } = useFormState({ control: form.control });

	return (
		<PageSectionLayout className="it-requests">
			<PageHeader
				headerText="Asset IMAC request"
				subtitleText="Install, move, add or change IT hardware and software."
				status={<span className="it-request-tile-code">IMS-F-001</span>}
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Asset IMAC request location",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "IT Requests", href: IT_REQUEST_BASE_PATH },
						{ label: "Asset IMAC" },
					],
					separator: "›",
				}}
			/>

			<FormProvider {...form}>
				<form noValidate onSubmit={submit}>
					<Card
						padding="spacious"
						footer={
							<div className="bottom-buttons-bar-between">
								<Button
									type="button"
									text="Cancel"
									size="sm"
									appearance="standard"
									variant="outline"
									disabled={isSubmitting}
									onClick={cancel}
								/>
								<Button
									type="submit"
									text="Submit request"
									Icon={Send}
									size="sm"
									appearance="standard"
									variant="brand"
									loading={isSubmitting}
								/>
							</div>
						}
					>
						<div className="it-request-form">
							<FormValidationSummary
								errors={errors}
								fields={IMAC_SUMMARY_FIELDS}
								title="Please fix these before submitting"
								focusKey={submitCount}
							/>

							<ApplicantSection {...applicant} />

							<ItPolicyNote />

							<FormSection
								title="Hardware"
								subtitle="A new or replacement machine, peripherals, or a component to add or remove."
							>
								<div className="it-request-grid-2">
									<ItSelect
										name="installation"
										label="Desktop / laptop installation"
										options={INSTALLATION_OPTIONS}
										placeholder="Select if needed"
										isClearable
										optional
									/>
									<ItMultiSelect
										name="peripherals"
										label="Peripherals"
										options={PERIPHERAL_OPTIONS}
										placeholder="Select any peripherals needed"
									/>
								</div>
								<ItRadio
									name="hardwareAction"
									groupLabel="Hardware component"
									options={HARDWARE_ACTION_OPTIONS}
								/>
								<div className="it-request-grid-2">
									<ItInput
										name="componentType"
										label="Component type"
										placeholder="e.g. RAM, SSD"
										optional
									/>
									<ItInput
										name="componentName"
										label="Component name"
										placeholder="e.g. 16 GB DDR4"
										optional
									/>
								</div>
							</FormSection>

							<FormSection
								title="Asset ownership change"
								subtitle="Hand an asset over from one person to another. Fill in both sides."
							>
								<div className="it-request-grid-2">
									{/* Two columns, so each side reads together on mobile too. */}
									<div className="it-request-stack">
										<ItInput name="ownershipFromName" label="From: name" optional />
										<ItInput
											name="ownershipFromEmpId"
											label="From: employee ID"
											optional
										/>
									</div>
									<div className="it-request-stack">
										<ItInput name="ownershipToName" label="To: name" optional />
										<ItInput
											name="ownershipToEmpId"
											label="To: employee ID"
											optional
										/>
									</div>
								</div>
							</FormSection>

							<FormSection
								title="Asset movement"
								subtitle="Move an asset between locations."
							>
								<div className="it-request-grid-2">
									<ItInput name="movementFrom" label="Move from" optional />
									<ItInput name="movementTo" label="Move to" optional />
								</div>
							</FormSection>

							<FormSection
								title="Software"
								subtitle="Software outside the Common Operating Environment (COE) needs a reason, as does removing COE software."
							>
								<div className="it-request-grid-3">
									<ItInput
										name="nonCoeSoftwareName"
										label="Non-COE software to install"
										optional
									/>
									<ItInput
										name="nonCoeSoftwareVersion"
										label="Version"
										optional
									/>
									<ItInput
										name="nonCoeReason"
										label="Reason for using non-COE software"
										optional
									/>
									<ItInput
										name="coeRemovalSoftwareName"
										label="COE software to remove"
										optional
									/>
									<ItInput
										name="coeRemovalSoftwareVersion"
										label="Version"
										optional
									/>
									<ItInput
										name="coeRemovalReason"
										label="Reason for removal"
										optional
									/>
								</div>
							</FormSection>

							<FormSection title="Other">
								<div className="it-request-grid-2">
									<ItInput
										name="fortiToken"
										label="Forti Token"
										helperText="VPN token requirement, if any"
										isTooltip={false}
										optional
									/>
								</div>
								<ItTextarea
									name="otherSpecification"
									label="Other specification"
									rows={3}
									maxLength={1000}
									optional
								/>
								<ItTextarea
									name="remark"
									label="Remark"
									rows={3}
									maxLength={1000}
									optional
								/>
							</FormSection>
						</div>
					</Card>
				</form>
			</FormProvider>
		</PageSectionLayout>
	);
};

export default ImacRequestPage;
