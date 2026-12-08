// Asset IMAC (IMS-F-001): Install, Move, Add, Change of IT assets.
// Every request item is optional on its own, but a request must ask for at
// least one thing, and paired fields (from/to, name/version/reason) must be
// filled together so IT gets a complete instruction.
import { z } from "zod";

import {
	APPLICANT_SUMMARY_FIELDS,
	applicantShape,
	emptyApplicant,
	refineApplicant,
} from "./applicant.schema";

// TODO(confirm with IT): the Fiori dropdowns were empty in the screenshots,
// so these option lists are placeholders until the real values are known.
export const INSTALLATION_OPTIONS = [
	{ label: "New desktop", value: "NEW_DESKTOP" },
	{ label: "New laptop", value: "NEW_LAPTOP" },
	{ label: "Desktop replacement", value: "DESKTOP_REPLACEMENT" },
	{ label: "Laptop replacement", value: "LAPTOP_REPLACEMENT" },
	{ label: "Re-installation / re-imaging", value: "REINSTALLATION" },
];

export const PERIPHERAL_OPTIONS = [
	{ label: "Monitor", value: "MONITOR" },
	{ label: "Keyboard", value: "KEYBOARD" },
	{ label: "Mouse", value: "MOUSE" },
	{ label: "Headset", value: "HEADSET" },
	{ label: "Webcam", value: "WEBCAM" },
	{ label: "Docking station", value: "DOCKING_STATION" },
	{ label: "Printer", value: "PRINTER" },
	{ label: "Scanner", value: "SCANNER" },
	{ label: "Data card / dongle", value: "DATA_CARD" },
];

export const HARDWARE_ACTION_OPTIONS = [
	{ label: "Add new component", value: "ADD" },
	{ label: "Remove component", value: "REMOVE" },
];

const text = z.string().trim();

const imacDetailsShape = {
	installation: text,
	peripherals: z.array(z.string()),
	ownershipFromName: text,
	ownershipFromEmpId: text,
	ownershipToName: text,
	ownershipToEmpId: text,
	movementFrom: text,
	movementTo: text,
	hardwareAction: z.union([z.literal(""), z.enum(["ADD", "REMOVE"])]),
	componentType: text,
	componentName: text,
	nonCoeSoftwareName: text,
	nonCoeSoftwareVersion: text,
	nonCoeReason: text,
	coeRemovalSoftwareName: text,
	coeRemovalSoftwareVersion: text,
	coeRemovalReason: text,
	fortiToken: text,
	otherSpecification: text.max(1000, "Keep this under 1000 characters"),
	remark: text.max(1000, "Keep this under 1000 characters"),
};

export type ImacDetailsKey = keyof typeof imacDetailsShape;

/** Groups whose fields go together: fill one, fill all. */
const PAIRED_GROUPS: Array<{ fields: ImacDetailsKey[]; what: string }> = [
	{
		fields: [
			"ownershipFromName",
			"ownershipFromEmpId",
			"ownershipToName",
			"ownershipToEmpId",
		],
		what: "the asset ownership change",
	},
	{ fields: ["movementFrom", "movementTo"], what: "the asset movement" },
	{
		fields: ["hardwareAction", "componentType", "componentName"],
		what: "the hardware component",
	},
	{
		fields: ["nonCoeSoftwareName", "nonCoeSoftwareVersion", "nonCoeReason"],
		what: "the non-COE software install",
	},
	{
		fields: [
			"coeRemovalSoftwareName",
			"coeRemovalSoftwareVersion",
			"coeRemovalReason",
		],
		what: "the COE software removal",
	},
];

const isFilled = (value: unknown) =>
	Array.isArray(value) ? value.length > 0 : Boolean(value);

/** Fields that count as "asking for something" (remarks alone do not). */
export const IMAC_REQUEST_FIELDS: ImacDetailsKey[] = [
	"installation",
	"peripherals",
	...PAIRED_GROUPS.flatMap((group) => group.fields),
	"fortiToken",
	"otherSpecification",
];

export const imacSchema = z
	.object({ ...applicantShape, ...imacDetailsShape })
	.superRefine((values, ctx) => {
		refineApplicant(values, ctx);

		for (const group of PAIRED_GROUPS) {
			if (!group.fields.some((field) => isFilled(values[field]))) continue;
			for (const field of group.fields) {
				if (!isFilled(values[field])) {
					ctx.addIssue({
						code: z.ZodIssueCode.custom,
						path: [field],
						message: `Required to complete ${group.what}`,
					});
				}
			}
		}

		if (!IMAC_REQUEST_FIELDS.some((field) => isFilled(values[field]))) {
			ctx.addIssue({
				code: z.ZodIssueCode.custom,
				path: ["installation"],
				message:
					"Choose at least one thing to request: an installation, peripherals, a move, a change or software",
			});
		}
	});

export type ImacFormValues = z.infer<typeof imacSchema>;

export const imacDefaultValues: ImacFormValues = {
	...emptyApplicant,
	installation: "",
	peripherals: [],
	ownershipFromName: "",
	ownershipFromEmpId: "",
	ownershipToName: "",
	ownershipToEmpId: "",
	movementFrom: "",
	movementTo: "",
	hardwareAction: "",
	componentType: "",
	componentName: "",
	nonCoeSoftwareName: "",
	nonCoeSoftwareVersion: "",
	nonCoeReason: "",
	coeRemovalSoftwareName: "",
	coeRemovalSoftwareVersion: "",
	coeRemovalReason: "",
	fortiToken: "",
	otherSpecification: "",
	remark: "",
};

/** Order and labels for the error summary at the top of the form. */
export const IMAC_SUMMARY_FIELDS = [
	...APPLICANT_SUMMARY_FIELDS,
	{ name: "installation", label: "Desktop / laptop installation" },
	{ name: "ownershipFromName", label: "Ownership change: from name" },
	{ name: "ownershipFromEmpId", label: "Ownership change: from employee ID" },
	{ name: "ownershipToName", label: "Ownership change: to name" },
	{ name: "ownershipToEmpId", label: "Ownership change: to employee ID" },
	{ name: "movementFrom", label: "Asset movement from" },
	{ name: "movementTo", label: "Asset movement to" },
	{ name: "hardwareAction", label: "Hardware component: add or remove" },
	{ name: "componentType", label: "Component type" },
	{ name: "componentName", label: "Component name" },
	{ name: "nonCoeSoftwareName", label: "Non-COE software name" },
	{ name: "nonCoeSoftwareVersion", label: "Non-COE software version" },
	{ name: "nonCoeReason", label: "Reason for non-COE software" },
	{ name: "coeRemovalSoftwareName", label: "COE software to remove" },
	{ name: "coeRemovalSoftwareVersion", label: "COE software version" },
	{ name: "coeRemovalReason", label: "Reason for COE removal" },
	{ name: "otherSpecification", label: "Other specification" },
	{ name: "remark", label: "Remark" },
];
