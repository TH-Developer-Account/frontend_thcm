/** Where the current financial year stands (from the server; days counted in IST). */
export interface YearEndInfo {
	/** Start year: 2026 = Apr 2026 to Mar 2027. */
	financialYear: number;
	financialYearLabel: string;
	/** Last day of the year, YYYY-MM-DD. */
	lastDay: string;
	/** Days left including today (31 March = 1). */
	daysLeft: number;
	/** The reminder period has started (last 15 days). */
	warning: boolean;
}

/** Year-end info on one claim waiting for the retiree. */
export interface ClaimYearEnd extends YearEndInfo {
	/** False once the claim's year has ended. */
	canSubmit: boolean;
	blockedMessage: string | null;
}
