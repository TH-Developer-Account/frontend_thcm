// modules/audit/dealerAudit/hooks/useAdminDashboardAudits.ts
//
// The full audit list for the admin dashboard's calendar, upcoming list,
// needs-action list and score bands. Counts come from useTrackerSummary
// instead, so they are never recomputed here.

import { useQuery } from "@tanstack/react-query";

import { getAuditActionErrorMessage } from "../../shared/audit-error.utils";
import { dealerCycleApi } from "../cycle/dealer-cycle.api";
import { adminDashboardAuditsKey } from "../dealer-audit.queries";
import type { DealerAuditListItem } from "../dealer-audit.types";

const NO_ITEMS: DealerAuditListItem[] = [];

export function useAdminDashboardAudits() {
	const query = useQuery({
		queryKey: adminDashboardAuditsKey,
		// No filters: the dashboard covers the whole cycle, like the tracker's
		// unfiltered summary.
		queryFn: () => dealerCycleApi.getAllAudits({}),
		staleTime: 30_000,
	});

	return {
		items: query.data ?? NO_ITEMS,
		isLoading: query.isLoading,
		isError: query.isError,
		errorMessage: query.isError
			? getAuditActionErrorMessage(query.error, "audit list")
			: null,
		refetch: query.refetch,
	};
}
