import type { LucideIcon } from "lucide-react";
import { HardDrive, KeyRound, MonitorSmartphone } from "lucide-react";

// App key the backend uses for this module (APP_KEY in access-request.contants.ts).
export const IT_REQUEST_APP_KEY = "ACCESS_REQUEST";

export const IT_REQUEST_BASE_PATH = "/it-requests";

// Same values the backend accepts in ACCESS_REQUEST_CATEGORIES.
export type ItRequestCategory = "ERP" | "NON_ERP" | "IMAC";

export type ItRequestTile = {
	category: ItRequestCategory;
	slug: string;
	formCode: string;
	title: string;
	description: string;
	highlights: string[];
	icon: LucideIcon;
};

// One tile per request type on the IT Requests dashboard. Form codes match
// the SAP Fiori forms these screens replace.
export const IT_REQUEST_TILES: ItRequestTile[] = [
	{
		category: "ERP",
		slug: "erp",
		formCode: "EBA-F-001",
		title: "ERP User",
		description: "Create a new SAP user or change an existing user's access.",
		highlights: ["New SAP user ID", "Role and authorisation changes"],
		icon: KeyRound,
	},
	{
		category: "NON_ERP",
		slug: "non-erp",
		formCode: "IMS-F-004",
		title: "Non ERP Access",
		description: "Request access to IT services outside SAP.",
		highlights: [
			"Domain login, email and internet",
			"OS user, design and other applications",
			"Email on mobile and mass mailing",
		],
		icon: MonitorSmartphone,
	},
	{
		category: "IMAC",
		slug: "imac",
		formCode: "IMS-F-001",
		title: "Asset IMAC",
		description: "Install, move, add or change IT hardware and software.",
		highlights: [
			"Desktop or laptop and peripherals",
			"Asset movement and ownership change",
			"Non-COE software and Forti Token",
		],
		icon: HardDrive,
	},
];

export const getTileBySlug = (slug: string | undefined) =>
	IT_REQUEST_TILES.find((tile) => tile.slug === slug);
