// modules/audit/dealerAudit/hooks/useDealerAudits.ts
//
// Read-side queries (server state only). Keys come from dealerAuditKeys.

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { DEALER_AUDIT_RULES } from "../config/dealer-audit.config.ts";
import { dealerAuditApi } from "../api/dealer-audit.api.ts";
import { dealerAuditKeys } from "../utils/dealer-audit.queries.ts";
import { normalizeAuditListParams } from "../utils/dealer-audit.mappers.ts";
import type {
	DealerAuditListParams,
	DealerAuditStatus,
} from "../types/dealer-audit.types.ts";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { useMemo } from "react";
import {
	getAuditReminders,
	type DealerAuditReminder,
	type ReminderAudience,
	type ReminderSubject,
} from "../utils/dealer-audit.sla.ts";

const MASTER_STALE_MS = DEALER_AUDIT_RULES.list.masterDataStaleTimeMs;

/** Server-side paginated / filtered / sorted audit list. */
export function useDealerAuditList(params: Partial<DealerAuditListParams>) {
	const normalized = normalizeAuditListParams(params);

	const query = useQuery({
		queryKey: dealerAuditKeys.list(normalized),
		queryFn: ({ signal }) => dealerAuditApi.getAudits(normalized, signal),
		placeholderData: keepPreviousData,
		staleTime: 30_000,
	});

	return {
		items: query.data?.items ?? [],
		totalItems: query.data?.totalItems ?? 0,
		totalPages: query.data?.totalPages ?? 0,
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		isError: query.isError,
		errorMessage: query.isError
			? getAuditActionErrorMessage(query.error, "audit list")
			: null,
		refetch: query.refetch,
	};
}

/** The API's largest page. */
const ALL_PAGE_SIZE = 100;
/** Safety stop: 2,000 audits. */
const ALL_MAX_PAGES = 20;

/**
 * Every audit the user may see (optionally limited to some statuses), for
 * screens that count, search and sort the whole set in the browser.
 */
export function useAllDealerAudits(statuses?: readonly DealerAuditStatus[]) {
	const params: Partial<DealerAuditListParams> = {
		pageSize: ALL_PAGE_SIZE,
		...(statuses ? { statuses: [...statuses] } : {}),
	};

	const query = useQuery({
		queryKey: [...dealerAuditKeys.list(params), "all"],
		queryFn: async ({ signal }) => {
			const first = await dealerAuditApi.getAudits(
				{ ...params, page: 1 },
				signal,
			);
			const pages = Math.min(first.totalPages, ALL_MAX_PAGES);
			const rest = await Promise.all(
				Array.from({ length: Math.max(0, pages - 1) }, (_, index) =>
					dealerAuditApi.getAudits({ ...params, page: index + 2 }, signal),
				),
			);
			return [first, ...rest].flatMap((page) => page.items);
		},
		staleTime: 30_000,
	});

	const items = useMemo(() => query.data ?? [], [query.data]);

	return {
		items,
		isLoading: query.isLoading,
		isError: query.isError,
		errorMessage: query.isError
			? getAuditActionErrorMessage(query.error, "audit list")
			: null,
		refetch: query.refetch,
	};
}

export function useDealerAudit(auditId: string | undefined) {
	return useQuery({
		queryKey: dealerAuditKeys.detail(auditId ?? ""),
		queryFn: ({ signal }) => dealerAuditApi.getAudit(auditId ?? "", signal),
		enabled: Boolean(auditId),
		staleTime: 30_000,
	});
}

export function useDealerAuditChecklist(auditId: string | undefined) {
	return useQuery({
		queryKey: dealerAuditKeys.checklist(auditId ?? ""),
		queryFn: ({ signal }) =>
			dealerAuditApi.getChecklist(auditId ?? "", signal),
		enabled: Boolean(auditId),
		// Item saves patch this cache directly, so a short staleTime would
		// only cause redundant refetches while someone is working.
		staleTime: 60_000,
	});
}

/** Pass enabled=false for roles that must not see the workflow trail. */
export function useDealerAuditHistory(
	auditId: string | undefined,
	enabled: boolean,
) {
	return useQuery({
		queryKey: dealerAuditKeys.history(auditId ?? ""),
		queryFn: ({ signal }) =>
			dealerAuditApi.getAuditHistory(auditId ?? "", signal),
		enabled: Boolean(auditId) && enabled,
		staleTime: 30_000,
	});
}

export function useDealerAuditReport(
	auditId: string | undefined,
	enabled: boolean,
) {
	return useQuery({
		queryKey: dealerAuditKeys.report(auditId ?? ""),
		queryFn: ({ signal }) =>
			dealerAuditApi.getAuditReport(auditId ?? "", signal),
		enabled: Boolean(auditId) && enabled,
		staleTime: 60_000,
	});
}

export function useDealerOptions(enabled = true) {
	return useQuery({
		queryKey: dealerAuditKeys.dealerOptions(),
		queryFn: ({ signal }) => dealerAuditApi.getDealerOptions(signal),
		enabled,
		staleTime: MASTER_STALE_MS,
	});
}

export function useReviewerOptions(enabled = true) {
	return useQuery({
		queryKey: dealerAuditKeys.reviewerOptions(),
		queryFn: ({ signal }) => dealerAuditApi.getReviewerOptions(signal),
		enabled,
		staleTime: MASTER_STALE_MS,
	});
}

/** In-app reminders for the current user (e-mail / push are backend jobs). */
export function useAuditReminders(
	audit: ReminderSubject | undefined,
	audience: ReminderAudience,
): DealerAuditReminder[] {
	const status = audit?.status;
	const dueAt = audit?.dueAt ?? null;
	const period = audit?.period;

	return useMemo(
		() =>
			status && period
				? getAuditReminders({ status, dueAt, period }, audience, new Date())
				: [],
		[audience, dueAt, period, status],
	);
}

/** Zone names for the zone filter. They change rarely, so they stay cached. */
export function useAuditZones() {
	return useQuery({
		queryKey: [...dealerAuditKeys.all, "zones"],
		queryFn: ({ signal }) => dealerAuditApi.getZones(signal),
		staleTime: MASTER_STALE_MS,
	});
}

/** Dealer users grouped by dealership, for the read-only listing. */
export function useDealerUsers() {
	return useQuery({
		queryKey: [...dealerAuditKeys.all, "dealer-users"],
		queryFn: ({ signal }) => dealerAuditApi.getDealerUsers(signal),
		staleTime: MASTER_STALE_MS,
	});
}
