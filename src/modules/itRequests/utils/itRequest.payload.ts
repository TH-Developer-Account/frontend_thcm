// Form values -> POST /access-request body. Applicant fields go to their own
// columns; everything category-specific goes into `details` (Json), matching
// the backend AccessRequest model.
import type { ItRequestCategory } from "./itRequest.constants";
import type { EmployeeType, emptyApplicant } from "./applicant.schema";
import {
	HARDWARE_ACTION_OPTIONS,
	INSTALLATION_OPTIONS,
	PERIPHERAL_OPTIONS,
	type ImacFormValues,
} from "./imac.schema";

export type AccessRequestPayload = {
	category: ItRequestCategory;
	employeeType: EmployeeType;
	description: string;
	details: Record<string, unknown>;
	applicantFirstName: string;
	applicantMiddleName: string | null;
	applicantLastName: string;
	applicantDesignation: string;
	applicantEmployeeId: string | null;
	applicantAgencyName: string | null;
	applicantLocation: string | null;
	applicantDepartment: string;
	applicantTelOffice: string | null;
	applicantMobileNumber: string;
	applicantEmail: string;
};

export const orNull = (value: string) => (value ? value : null);

export const labelOf = (
	options: ReadonlyArray<{ label: string; value: string }>,
	value: string,
) => options.find((option) => option.value === value)?.label ?? value;

export type ApplicantValues = Omit<
	typeof emptyApplicant,
	"onBehalf" | "lookupEmployeeId"
>;

// The form holds the department's master id (divisions); the request stores
// its name, which is what people read and what approver routing keys on.
export const applicantPayload = (
	values: ApplicantValues,
	departmentName: string,
) => ({
	employeeType: values.employeeType,
	applicantFirstName: values.applicantFirstName,
	applicantMiddleName: orNull(values.applicantMiddleName),
	applicantLastName: values.applicantLastName,
	applicantDesignation: values.applicantDesignation,
	applicantEmployeeId: orNull(values.applicantEmployeeId),
	applicantAgencyName: orNull(values.applicantAgencyName),
	applicantLocation: orNull(values.applicantLocation),
	applicantDepartment: departmentName || values.applicantDepartment,
	applicantTelOffice: orNull(values.applicantTelOffice),
	applicantMobileNumber: values.applicantMobileNumber,
	applicantEmail: values.applicantEmail,
});

/** One line naming what was asked for, used as the request description. */
const describeImac = (values: ImacFormValues): string => {
	const parts = [
		values.installation &&
			labelOf(INSTALLATION_OPTIONS, values.installation),
		values.peripherals.length > 0 &&
			`Peripherals: ${values.peripherals
				.map((value) => labelOf(PERIPHERAL_OPTIONS, value))
				.join(", ")}`,
		values.ownershipToName && "Asset ownership change",
		values.movementTo && "Asset movement",
		values.hardwareAction &&
			labelOf(HARDWARE_ACTION_OPTIONS, values.hardwareAction),
		values.nonCoeSoftwareName &&
			`Install ${values.nonCoeSoftwareName} (non-COE)`,
		values.coeRemovalSoftwareName &&
			`Remove ${values.coeRemovalSoftwareName}`,
		values.fortiToken && "Forti Token",
		values.otherSpecification && "Other specification",
	].filter(Boolean);

	return `Asset IMAC: ${parts.join("; ")}`;
};

export const imacToPayload = (
	values: ImacFormValues,
	departmentName: string,
): AccessRequestPayload => {
	const details: Record<string, unknown> = {
		installation: values.installation || null,
		peripherals: values.peripherals,
		ownershipChange: values.ownershipToName
			? {
					fromName: values.ownershipFromName,
					fromEmployeeId: values.ownershipFromEmpId,
					toName: values.ownershipToName,
					toEmployeeId: values.ownershipToEmpId,
				}
			: null,
		movement: values.movementTo
			? { from: values.movementFrom, to: values.movementTo }
			: null,
		hardwareComponent: values.hardwareAction
			? {
					action: values.hardwareAction,
					type: values.componentType,
					name: values.componentName,
				}
			: null,
		nonCoeSoftwareInstall: values.nonCoeSoftwareName
			? {
					name: values.nonCoeSoftwareName,
					version: values.nonCoeSoftwareVersion,
					reason: values.nonCoeReason,
				}
			: null,
		coeSoftwareRemoval: values.coeRemovalSoftwareName
			? {
					name: values.coeRemovalSoftwareName,
					version: values.coeRemovalSoftwareVersion,
					reason: values.coeRemovalReason,
				}
			: null,
		fortiToken: values.fortiToken || null,
		otherSpecification: values.otherSpecification || null,
		remark: values.remark || null,
		raisedOnBehalf: values.onBehalf,
		applicantDepartmentId: values.applicantDepartment,
	};

	return {
		category: "IMAC",
		description: describeImac(values),
		details,
		...applicantPayload(values, departmentName),
	};
};
