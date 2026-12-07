// modules/audit/dealerAudit/hooks/useDealerCycle.ts
//
// Queries + mutations for the cycle screens. Server state only. Errors are
// not toasted here: dialogs / pages render `mutation.error` inline so the
// user keeps what they typed and can retry.

import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { useToast } from "../../../../context/Auth/AuthContext";
import { useDebounce } from "../../../../hooks/useDebounce";
import {
	adminDashboardAuditsKey,
	dealerAuditKeys,
} from "../utils/dealer-audit.queries.ts";
import type {
	DealerAuditDealerOption,
	DealerAuditPeriod,
} from "../types/dealer-audit.types.ts";
import { useReviewerOptions } from "./useDealerAudits";
import { dealerCycleApi } from "../api/dealer-cycle.api.ts";
import type { DealerPageQuery } from "../api/dealer-cycle.api.ts";
import {
	dealerCycleContent as content,
	formatCycleMessage as format,
} from "../content/dealer-cycle.content.ts";
import { computeDealerEligibility } from "../utils/dealer-cycle.logic.ts";
import { dealerCycleKeys } from "../utils/dealer-cycle.queries.ts";
import type {
	AuditTrackerSummaryParams,
	CreateAuditCycleFormValues,
	ResendReportVariables,
	SendReminderVariables,
} from "../types/dealer-cycle.types.ts";

// ── Reads ─────────────────────────────────────────────────────────────

export function useTrackerSummary(params: Partial<AuditTrackerSummaryParams>) {
	return useQuery({
		queryKey: dealerCycleKeys.summary(params),
		queryFn: ({ signal }) => dealerCycleApi.getTrackerSummary(params, signal),
		placeholderData: keepPreviousData,
		staleTime: 30_000,
	});
}

export function useReviewQueueCounts(enabled = true) {
	return useQuery({
		queryKey: dealerCycleKeys.queueCounts(),
		queryFn: ({ signal }) => dealerCycleApi.getQueueCounts(signal),
		enabled,
		staleTime: 30_000,
	});
}

const periodKey = (period: DealerAuditPeriod): string =>
	`${period.type}:${period.year}:${period.quarter ?? "-"}`;

// Module-level so "no data yet" keeps one identity between renders.
const NO_DEALERS: DealerAuditDealerOption[] = [];

/**
 * One page of dealers for the dealer step. Every dealer seen so far is kept,
 * so selections from other pages / searches still have names in later steps.
 */
export function useDealerCandidates(input: {
	enabled: boolean;
	period: DealerAuditPeriod;
	query: DealerPageQuery;
}) {
	const { enabled, period, query } = input;
	const search = useDebounce(query.search, 300);
	const request = { ...query, search };

	const pageQuery = useQuery({
		queryKey: [...dealerCycleKeys.all, "dealers", request],
		queryFn: ({ signal }) => dealerCycleApi.getDealerPage(request, signal),
		enabled,
		placeholderData: keepPreviousData,
		staleTime: 5 * 60_000,
		refetchOnWindowFocus: false,
	});

	// Loaded once per period, not on every search. If it fails, nobody is shown
	// as "already audited"; the server still rejects duplicates at launch.
	const audits = useQuery({
		queryKey: dealerCycleKeys.eligibility("all", periodKey(period)),
		queryFn: () =>
			dealerCycleApi.getAllAudits({
				periodType: period.type,
				year: period.year,
				quarter: period.quarter,
			}),
		enabled,
		staleTime: 5 * 60_000,
		refetchOnWindowFocus: false,
	});

	const pageDealers = pageQuery.data?.items ?? NO_DEALERS;
	const [seen, setSeen] = useState<Record<string, DealerAuditDealerOption>>({});
	useEffect(() => {
		if (pageDealers.length === 0) return;
		setSeen((current) => ({
			...current,
			...Object.fromEntries(pageDealers.map((d) => [d.id, d])),
		}));
	}, [pageDealers]);

	const dealers = useMemo(() => Object.values(seen), [seen]);
	const eligibility = useMemo(
		() =>
			computeDealerEligibility({
				dealers,
				existingAudits: audits.data ?? [],
				period,
				templateFacilityType: null,
			}),
		[dealers, audits.data, period],
	);

	return {
		dealers,
		pageDealers,
		eligibility,
		totalItems: pageQuery.data?.totalItems ?? 0,
		totalPages: pageQuery.data?.totalPages ?? 1,
		isLoading: pageQuery.isLoading || audits.isLoading,
		isFetching: pageQuery.isFetching,
		isError: pageQuery.isError,
		refetch: () => Promise.all([pageQuery.refetch(), audits.refetch()]),
	};
}

/**
 * Reviewers for the assignment step. Each option already carries the zones it
 * covers and its open-audit count, so no second request is needed.
 */
export function useReviewerWorkload(enabled: boolean) {
	const reviewers = useReviewerOptions(enabled);

	return {
		reviewers: reviewers.data ?? [],
		isLoading: reviewers.isLoading,
		isError: reviewers.isError,
		refetch: reviewers.refetch,
	};
}

// ── Writes ────────────────────────────────────────────────────────────

export function useLaunchAuditCycle() {
	const queryClient = useQueryClient();
	const { showToast } = useToast();

	return useMutation({
		mutationFn: (values: CreateAuditCycleFormValues) =>
			dealerCycleApi.launchCycle(values),
		onSuccess: (result) => {
			// Lists, KPIs and queue counts all change; nothing outside audits does.
			void queryClient.invalidateQueries({
				queryKey: dealerAuditKeys.audits(),
			});
			void queryClient.invalidateQueries({ queryKey: dealerCycleKeys.all });
			void queryClient.invalidateQueries({
				queryKey: dealerAuditKeys.reviewerOptions(),
			});
			showToast({
				type: "success",
				title: content.wizard.title,
				description: format(content.wizard.success, {
					count: result.createdCount,
				}),
			});
		},
	});
}

export function useSendReminders() {
	const queryClient = useQueryClient();
	const { showToast } = useToast();

	return useMutation({
		mutationFn: (variables: SendReminderVariables) =>
			dealerCycleApi.sendReminders(variables),
		onSuccess: (result) => {
			// Reminders don't change status, but the admin calendar and lists
			// should show the latest audit data after a reminder goes out.
			void queryClient.invalidateQueries({ queryKey: adminDashboardAuditsKey });
			showToast({
				type: "success",
				title: content.tracker.actions.remind,
				description: format(content.tracker.reminderSent, {
					count: result.sentCount,
				}),
			});
		},
	});
}

export function useResendReport() {
	const queryClient = useQueryClient();
	const { showToast } = useToast();

	return useMutation({
		mutationFn: (variables: ResendReportVariables) =>
			dealerCycleApi.resendReport(variables),
		onSuccess: (result, variables) => {
			void queryClient.invalidateQueries({
				queryKey: dealerAuditKeys.history(variables.auditId),
			});
			showToast({
				type: "success",
				title: content.reports.resend,
				description: format(content.reports.resendSuccess, {
					count: result.recipientCount,
				}),
			});
		},
	});
}
