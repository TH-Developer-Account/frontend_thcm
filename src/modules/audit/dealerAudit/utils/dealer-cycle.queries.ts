// modules/audit/dealerAudit/cycle/dealer-cycle.queries.ts
//
// Query keys for the cycle screens. They live UNDER dealerAuditKeys.all so a
// single invalidate on dealerAuditKeys.audits() still refreshes everything.

import { dealerAuditKeys } from "./dealer-audit.queries.ts";
import { normalizeSummaryParams } from "./dealer-cycle.mappers.ts";
import type { AuditTrackerSummaryParams } from "../types/dealer-cycle.types.ts";

export const dealerCycleKeys = {
	all: [...dealerAuditKeys.all, "cycle"] as const,
	summary: (params: Partial<AuditTrackerSummaryParams>) =>
		[...dealerCycleKeys.all, "summary", normalizeSummaryParams(params)] as const,
	queueCounts: () => [...dealerCycleKeys.all, "queue-counts"] as const,
	eligibility: (templateId: string, periodKey: string) =>
		[...dealerCycleKeys.all, "eligibility", templateId, periodKey] as const,
	workload: () => [...dealerCycleKeys.all, "workload"] as const,
};
