// Applicant block shared by every IT request form (ERP, Non ERP, IMAC).
// Field names match the backend AccessRequest columns (applicant*), so the
// payload mapper is a straight copy. Required fields mirror the Fiori form
// (marked * there): first name, last name, designation, department, mobile,
// email.
import { z } from "zod";

const trimmed = z.string().trim();
const required = (label: string) => trimmed.min(1, `${label} is required`);

export const EMPLOYEE_TYPE_OPTIONS = [
	{ label: "THCM employee", value: "EMPLOYEE" },
	{ label: "Non-employee (agency)", value: "NON_EMPLOYEE" },
] as const;

export type EmployeeType = (typeof EMPLOYEE_TYPE_OPTIONS)[number]["value"];

export const applicantShape = {
	onBehalf: z.boolean(),
	lookupEmployeeId: trimmed,
	employeeType: z.enum(["EMPLOYEE", "NON_EMPLOYEE"]),
	applicantFirstName: required("First name"),
	applicantMiddleName: trimmed,
	applicantLastName: required("Last name"),
	applicantDesignation: required("Designation"),
	applicantEmployeeId: trimmed,
	applicantAgencyName: trimmed,
	applicantLocation: trimmed,
	applicantDepartment: required("Department"),
	applicantTelOffice: trimmed,
	applicantMobileNumber: required("Mobile number").regex(
		/^[6-9]\d{9}$/,
		"Enter a 10-digit mobile number",
	),
	applicantEmail: required("Email").email("Enter a valid email address"),
};

type ApplicantValues = {
	employeeType: EmployeeType;
	applicantEmployeeId: string;
	applicantAgencyName: string;
};

/** Employees need an employee ID; agency staff need the agency name. */
export const refineApplicant = (
	values: ApplicantValues,
	ctx: z.RefinementCtx,
) => {
	if (values.employeeType === "EMPLOYEE" && !values.applicantEmployeeId) {
		ctx.addIssue({
			code: z.ZodIssueCode.custom,
			path: ["applicantEmployeeId"],
			message: "Employee ID is required for a THCM employee",
		});
	}
	if (values.employeeType === "NON_EMPLOYEE" && !values.applicantAgencyName) {
		ctx.addIssue({
			code: z.ZodIssueCode.custom,
			path: ["applicantAgencyName"],
			message: "Agency name is required for a non-employee",
		});
	}
};

export const emptyApplicant = {
	onBehalf: false,
	lookupEmployeeId: "",
	employeeType: "EMPLOYEE" as EmployeeType,
	applicantFirstName: "",
	applicantMiddleName: "",
	applicantLastName: "",
	applicantDesignation: "",
	applicantEmployeeId: "",
	applicantAgencyName: "",
	applicantLocation: "",
	applicantDepartment: "",
	applicantTelOffice: "",
	applicantMobileNumber: "",
	applicantEmail: "",
};

export const APPLICANT_SUMMARY_FIELDS = [
	{ name: "applicantFirstName", label: "First name" },
	{ name: "applicantLastName", label: "Last name" },
	{ name: "applicantDesignation", label: "Designation" },
	{ name: "applicantEmployeeId", label: "Employee ID" },
	{ name: "applicantAgencyName", label: "Agency name" },
	{ name: "applicantDepartment", label: "Department" },
	{ name: "applicantMobileNumber", label: "Mobile number" },
	{ name: "applicantEmail", label: "Email" },
];
