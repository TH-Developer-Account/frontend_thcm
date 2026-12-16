import { CheckCircle2, Clock3, ListChecks, Send, ShieldCheck } from "lucide-react";

import type {
	MedicalClaimListingTab,
	MedicalClaimStatus,
	MedicalClaimStatusQuery,
} from "../types/medicalClaimListing.types";
import { MEDICAL_CLAIM_STATUS_LABELS } from "./medicalClaimStatus.constants";

export const MEDICAL_CLAIM_LISTING_FILTER_TABS = [
	{
		value: "initiation",
		label: "Awaiting employee",
		shortLabel: "Awaiting",
		tooltipLabel:
			"Claims whose link was sent but not yet submitted by the employee",
		Icon: Send,
	},
	{
		value: "pendingOnMe",
		label: "Pending on me",
		shortLabel: "Pending",
		tooltipLabel: "View medical claims awaiting my approval",
		Icon: Clock3,
	},
	{
		value: "approvedByMe",
		label: "Approved by me",
		shortLabel: "Approved",
		tooltipLabel: "View medical claims approved by me",
		Icon: CheckCircle2,
	},
] as const satisfies ReadonlyArray<{
	value: MedicalClaimListingTab;
	label: string;
	shortLabel: string;
	tooltipLabel: string;
	Icon: typeof ShieldCheck;
}>;

/** Admins only: every claim from every claimant, with links and reminders. */
export const MEDICAL_CLAIM_ALL_CLAIMS_TAB = {
	value: "allClaims",
	label: "All claims",
	shortLabel: "All",
	tooltipLabel: "Every medical claim: open it, follow its status, send reminders",
	Icon: ListChecks,
} as const satisfies {
	value: MedicalClaimListingTab;
	label: string;
	shortLabel: string;
	tooltipLabel: string;
	Icon: typeof ShieldCheck;
};

export type MedicalClaimStatusFilter = "all" | MedicalClaimStatusQuery;

export type MedicalClaimStatusOption = {
	label: string;
	value: MedicalClaimStatusFilter;
};

const option = (value: MedicalClaimStatus): MedicalClaimStatusOption => ({
	label: MEDICAL_CLAIM_STATUS_LABELS[value],
	value,
});

/** Groups the backend understands besides plain statuses. */
const PENDING_OPTION: MedicalClaimStatusOption = {
	label: "Pending (any stage)",
	value: "PENDING",
};
const OVERDUE_OPTION: MedicalClaimStatusOption = {
	label: "SLA breached (over 3 working days)",
	value: "OVERDUE",
};

/** Status filter options per tab (values match the backend's ?status= exactly). */
export const getStatusOptionsForTab = (
	tab: MedicalClaimListingTab,
): MedicalClaimStatusOption[] => {
	if (tab === "initiation") return [];
	if (tab === "pendingOnMe") {
		return [
			{ label: "All statuses", value: "all" },
			option("IN_PROGRESS"),
			option("RECOMMENDED_FOR_PAYMENT"),
			OVERDUE_OPTION,
		];
	}
	const statuses: MedicalClaimStatus[] = [
		...(tab === "allClaims" ? (["AWAITING_EX_EMPLOYEE"] as MedicalClaimStatus[]) : []),
		"IN_PROGRESS",
		"RECOMMENDED_FOR_PAYMENT",
		"CLARIFICATION_REQUESTED",
		"APPROVED",
		"REJECTED",
		"CLOSED",
		...(tab === "allClaims" ? (["EXPIRED"] as MedicalClaimStatus[]) : []),
	];
	return [
		{ label: "All statuses", value: "all" },
		PENDING_OPTION,
		OVERDUE_OPTION,
		...statuses.map(option),
	];
};
