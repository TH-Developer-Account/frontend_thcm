import { LayoutGrid } from "lucide-react";

import type { SidebarItem } from "../../layout/layout.types";
import { IT_REQUEST_BASE_PATH } from "./utils/itRequest.constants";

// My Requests and Approvals entries get added here once those screens exist.
export const itRequestSidebar: SidebarItem[] = [
	{
		id: "it-request-dashboard",
		label: "Dashboard",
		icon: <LayoutGrid size={18} />,
		link: IT_REQUEST_BASE_PATH,
	},
];
