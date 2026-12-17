import { FilePlusCorner, FileText, Table, Users } from "lucide-react";
import type { SidebarItem } from "../../../layout/layout.types";
import { CPP_ACCESS } from "./cpp.access";

// useSidebarPermissions hides an item when the user lacks its permission.
export const cppSidebar: SidebarItem[] = [
	{
		id: "cpp-listing",
		label: "Listing",
		icon: <Table size={18} />,
		link: "/cpp/listing",
		permission: CPP_ACCESS.viewRequests,
	},
	{
		id: "cpp-reports",
		label: "Reports",
		icon: <FileText size={18} />,
		link: "/cpp/reports",
		permission: CPP_ACCESS.viewRequests,
	},
	{
		id: "cpp-create",
		label: "Create CPP Request",
		icon: <FilePlusCorner size={18} />,
		link: "/cpp/create",
		permission: CPP_ACCESS.editRequests,
	},
	{
		id: "cpp-approval-matrix",
		label: "Approval Matrix",
		icon: <Users size={18} />,
		link: "/cpp/approval-matrix",
		permission: CPP_ACCESS.admin,
	},
];
