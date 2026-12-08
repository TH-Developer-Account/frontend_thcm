// ERP User form values -> POST /access-request body (category "ERP").
import {
	ERP_NAME_FOR_OPTIONS,
	ERP_REQUEST_TYPE_OPTIONS,
	ERP_SYSTEM_OPTIONS,
	type ErpFormValues,
} from "./erp.schema";
import {
	applicantPayload,
	labelOf,
	type AccessRequestPayload,
} from "./itRequest.payload";

const describeErp = (values: ErpFormValues): string => {
	const action =
		values.requestType === "MAINTAIN"
			? `Maintain ERP user ${values.existingUserId}`
			: "Create ERP user";
	const systems = values.systems
		.map((value) => labelOf(ERP_SYSTEM_OPTIONS, value))
		.join(", ");
	const environments = values.nameFor
		.map((value) => labelOf(ERP_NAME_FOR_OPTIONS, value))
		.join(", ");

	return [
		action,
		systems && `Systems: ${systems}`,
		environments && `For: ${environments}`,
	]
		.filter(Boolean)
		.join("; ");
};

export const erpToPayload = (
	values: ErpFormValues,
	departmentName: string,
): AccessRequestPayload => ({
	category: "ERP",
	description: describeErp(values),
	details: {
		requestType: values.requestType,
		requestTypeLabel: labelOf(ERP_REQUEST_TYPE_OPTIONS, values.requestType),
		existingUserId:
			values.requestType === "MAINTAIN" ? values.existingUserId : null,
		systems: values.systems,
		nameFor: values.nameFor,
		purchaseOrg: values.purchaseOrg || null,
		profileTransaction: values.profileTransaction,
		activityDescription: values.activityDescription,
		raisedOnBehalf: values.onBehalf,
		applicantDepartmentId: values.applicantDepartment,
	},
	...applicantPayload(values, departmentName),
});
