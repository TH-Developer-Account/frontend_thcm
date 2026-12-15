import { CheckCircle2, CircleDashed, Clock3, Send, Wrench } from "lucide-react";

import type {
	EnrollmentListTab,
	EnrollmentStatus,
	EnrollmentTabCounts,
} from "../types/medicalEnrollment.types";

export const ENROLLMENT_TAB_ITEMS = [
	{ value: "all", label: "All", tooltipLabel: "Everyone on this year's list" },
	{
		value: "not_initiated",
		label: "Not initiated",
		Icon: CircleDashed,
		tooltipLabel: "No claim has been started yet",
	},
	{
		value: "awaiting",
		label: "Awaiting retiree",
		Icon: Send,
		tooltipLabel: "A link was sent and the retiree has not submitted",
	},
	{
		value: "in_progress",
		label: "In progress",
		Icon: Clock3,
		tooltipLabel: "A claim is being reviewed",
	},
	{
		value: "needs_fixing",
		label: "Needs fixing",
		Icon: Wrench,
		tooltipLabel: "Email or mobile is missing, so a claim cannot be initiated",
	},
] as const satisfies ReadonlyArray<{
	value: EnrollmentListTab;
	label: string;
	Icon?: typeof CheckCircle2;
	tooltipLabel: string;
}>;

export const COUNT_KEY_BY_TAB: Record<EnrollmentListTab, keyof EnrollmentTabCounts> = {
	all: "all",
	not_initiated: "notInitiated",
	awaiting: "awaiting",
	in_progress: "inProgress",
	needs_fixing: "needsFixing",
};

export const ENROLLMENT_STATUS_LABEL: Record<EnrollmentStatus, string> = {
	NOT_INITIATED: "Not initiated",
	AWAITING_RETIREE: "Awaiting retiree",
	IN_PROGRESS: "In progress",
	COMPLETED: "Completed",
	EXPIRED: "Expired",
};

/** Tone names understood by <Badge variant>. */
export const ENROLLMENT_STATUS_VARIANT: Record<EnrollmentStatus, string> = {
	NOT_INITIATED: "neutral",
	AWAITING_RETIREE: "pending",
	IN_PROGRESS: "info",
	COMPLETED: "success",
	EXPIRED: "neutral",
};

export const MISSING_FIELD_LABEL: Record<string, string> = {
	email: "email",
	mobile: "mobile",
	name: "name",
	employeeName: "name",
};
