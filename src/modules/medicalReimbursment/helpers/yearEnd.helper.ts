import type { StatusBanner } from "../components/ReimbursementClaimForm";
import type { ClaimYearEnd, YearEndInfo } from "../types/yearEnd.types";

/** "2027-03-26" -> "26 Mar 2027" (the string is a calendar date, so no time zone is involved). */
export const formatYmd = (value: string | null | undefined): string => {
	if (!value) return "";
	const [year, month, day] = value.split("-").map(Number);
	if (!year || !month || !day) return value;
	return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	});
};

const daysText = (days: number) =>
	days === 1 ? "today is the last day" : `${days} days left`;

/** What HR and admins see above the retiree list, or null when nothing needs saying. */
export const staffYearEndMessage = (
	yearEnd: YearEndInfo,
): { variant: "warning"; title: string; description: string } | null => {
	if (!yearEnd.warning) return null;
	return {
		variant: "warning",
		title: `${yearEnd.financialYearLabel} ends on ${formatYmd(yearEnd.lastDay)} (${daysText(yearEnd.daysLeft)})`,
		description: `Retirees who have not submitted are emailed a reminder automatically. A claim submitted before the year ends counts in ${yearEnd.financialYearLabel}, even if it is approved later. Claims started but not submitted by then expire and must be started again next year.`,
	};
};

/** What the retiree sees on the claim form, or null when nothing needs saying. */
export const retireeYearEndBanner = (
	yearEnd: ClaimYearEnd | null | undefined,
): StatusBanner | null => {
	if (!yearEnd) return null;
	if (!yearEnd.canSubmit) {
		return {
			variant: "error",
			title: "This claim can no longer be submitted",
			description:
				yearEnd.blockedMessage ??
				"The financial year for this claim has ended. Please contact HR.",
		};
	}
	if (yearEnd.warning) {
		return {
			variant: "warning",
			title: `Submit by ${formatYmd(yearEnd.lastDay)}`,
			description: `The financial year ends on ${formatYmd(yearEnd.lastDay)} (${daysText(yearEnd.daysLeft)}). A claim submitted before then counts in ${yearEnd.financialYearLabel}. After that this link stops working and HR will have to start a new claim.`,
		};
	}
	return null;
};
