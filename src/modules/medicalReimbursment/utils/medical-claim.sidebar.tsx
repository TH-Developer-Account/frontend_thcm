import { ShieldAlert, Table, Users } from "lucide-react";
import type { SidebarItem } from "../../../layout/layout.types";
/** Who may see and open the retiree pages (HR and administrators). */
export const MEDICAL_ENROLLMENT_ACCESS = {
	action: "read",
	app: "MEDICAL_CLAIM",
	module: "MEDICAL_CLAIM_ENROLLMENT",
} as const;

export const medicalClaimSidebar: SidebarItem[] = [
	{
		id: "form-listing",
		label: "Listing",
		icon: <Table size={18} />,
		link: "/medi-claim/listing",
	},
	{
		id: "retiree-enrollment",
		label: "Retiree Enrollment",
		icon: <Users size={18} />,
		link: "/medi-claim/enrollment",
		// Hidden for anyone without access to the retiree list.
		permission: MEDICAL_ENROLLMENT_ACCESS,
	},
	{
		id: "escalation-team",
		label: "Escalation Team",
		icon: <ShieldAlert size={18} />,
		link: "/medi-claim/escalation-team",
		appAdminOnly: "MEDICAL_CLAIM",
	},
];
