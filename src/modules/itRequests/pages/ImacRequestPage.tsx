// Asset IMAC request (IMS-F-001): Install, Move, Add, Change of IT assets.
// Replaces the Fiori "Asset IMAC" form. Same fields, grouped by what the
// person is asking for, with paired fields validated together.
import FormSection from "../components/FormSection";
import ItRequestFormLayout from "../components/ItRequestFormLayout";
import {
	ItInput,
	ItMultiSelect,
	ItRadio,
	ItSelect,
	ItTextarea,
} from "../components/ItRequestFields";
import { useImacForm } from "../hooks/useImacForm";
import {
	HARDWARE_ACTION_OPTIONS,
	IMAC_SUMMARY_FIELDS,
	INSTALLATION_OPTIONS,
	PERIPHERAL_OPTIONS,
} from "../utils/imac.schema";

const ImacRequestPage = () => {
	const controller = useImacForm();

	return (
		<ItRequestFormLayout
			title="Asset IMAC request"
			subtitle="Install, move, add or change IT hardware and software."
			formCode="IMS-F-001"
			breadcrumbLabel="Asset IMAC"
			summaryFields={IMAC_SUMMARY_FIELDS}
			controller={controller}
		>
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
		</ItRequestFormLayout>
	);
};

export default ImacRequestPage;
