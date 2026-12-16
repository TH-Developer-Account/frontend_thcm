// modules/guest/GuestSidebar.tsx
import {
	BarChart3,
	ClipboardList,
	History,
	Home,
	Hourglass,
	UserRound,
} from "lucide-react";
import type { SidebarItem } from "../../layout/layout.types";

export const guestSidebar: SidebarItem[] = [
	{
		id: "guest-home",
		label: "Home",
		icon: <Home size={18} />,
		link: "/guest/home",
	},
	{
		id: "guest-medical-claim-listing",
		label: "My Claims",
		icon: <ClipboardList size={18} />,
		link: "/guest/medi-claim/listing",
	},
	{
		id: "guest-medical-claim-pending",
		label: "Pending Claims",
		icon: <Hourglass size={18} />,
		link: "/guest/medi-claim/pending",
	},
	{
		id: "guest-medical-claim-past",
		label: "Past Claims",
		icon: <History size={18} />,
		link: "/guest/medi-claim/past",
	},
	{
		id: "guest-reports",
		label: "Reports",
		icon: <BarChart3 size={18} />,
		link: "/guest/reports",
	},
	{
		id: "guest-profile",
		label: "My Profile",
		icon: <UserRound size={18} />,
		link: "/guest/profile",
	},
];
