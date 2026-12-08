// ERP User (EBA-F-001): create a new SAP user or change an existing user's
// access. The Fiori launchpad had separate Create and Maintain tiles; here
// they are one form with a request type.
import { z } from "zod";

import {
	APPLICANT_SUMMARY_FIELDS,
	applicantShape,
	emptyApplicant,
	refineApplicant,
} from "./applicant.schema";

export const ERP_REQUEST_TYPE_OPTIONS = [
	{ label: "Create new user", value: "CREATE" },
	{ label: "Maintain existing user", value: "MAINTAIN" },
] as const;

// Option lists as they appear in the Fiori EBA-F-001 dropdowns.
export const ERP_NAME_FOR_OPTIONS = [
	{ label: "Dev", value: "DEV" },
	{ label: "QA", value: "QA" },
	{ label: "SOX", value: "SOX" },
	{ label: "PROD", value: "PROD" },
];

export const ERP_SYSTEM_OPTIONS = [
	{ label: "S/4 Hana", value: "S4_HANA" },
	{ label: "CRM", value: "CRM" },
	{ label: "BI", value: "BI" },
	{ label: "PI", value: "PI" },
	{ label: "Solman", value: "SOLMAN" },
	{ label: "EP", value: "EP" },
	{ label: "B-One", value: "B_ONE" },
	{ label: "SRM", value: "SRM" },
	{ label: "ByD", value: "BYD" },
	{ label: "C4C", value: "C4C" },
];

const text = z.string().trim();

export const erpSchema = z
	.object({
		...applicantShape,
		requestType: z.enum(["CREATE", "MAINTAIN"]),
		existingUserId: text,
		systems: z.array(z.string()),
		nameFor: z.array(z.string()),
		purchaseOrg: text,
		profileTransaction: text
			.min(1, "Profile transaction is required")
			.max(2000, "Keep this under 2000 characters"),
		activityDescription: text
			.min(1, "Activity description is required")
			.max(2000, "Keep this under 2000 characters"),
	})
	.superRefine((values, ctx) => {
		refineApplicant(values, ctx);
		if (values.requestType === "MAINTAIN" && !values.existingUserId) {
			ctx.addIssue({
				code: z.ZodIssueCode.custom,
				path: ["existingUserId"],
				message: "Enter the SAP user ID to change",
			});
		}
	});

export type ErpFormValues = z.infer<typeof erpSchema>;

export const erpDefaultValues: ErpFormValues = {
	...emptyApplicant,
	requestType: "CREATE",
	existingUserId: "",
	systems: [],
	nameFor: [],
	purchaseOrg: "",
	profileTransaction: "",
	activityDescription: "",
};

export const ERP_SUMMARY_FIELDS = [
	...APPLICANT_SUMMARY_FIELDS,
	{ name: "existingUserId", label: "Existing SAP user ID" },
	{ name: "profileTransaction", label: "Profile transaction" },
	{ name: "activityDescription", label: "Activity description" },
];
