import { Table, Users } from "lucide-react";
import type { SidebarItem } from "../../../layout/layout.types";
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
	},
];
