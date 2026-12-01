// modules/audit/dealerAudit/cycle/dealer-cycle.api.ts
//
// HTTP operations for the cycle screens. Same rules as dealer-audit.api.ts:
// typed in / typed (domain) out, no toasts, no cache work, every call logged
// to the console in dev. All calls go through ServerAxios.

import { ServerAxios } from "../../../../services/ServerAxios";
import { logAuditApi } from "../../shared/audit-api-log";
import type {
	AuditApiLogEntry,
	AuditApiLogSource,
} from "../../shared/audit-api-log";
import { dealerAuditApi } from "../dealer-audit.api";
import type {
	ApiEnvelope,
	DealerAuditListItem,
	DealerAuditListParams,
	PaginatedResult,
} from "../dealer-audit.types";
import { mapDealerOptionResponse } from "../dealer-audit.mappers";
import type { DealerAuditDealerOptionResponse } from "../dealer-audit.types";
import {
	mapFormToCreateCyclePayload,
	mapLaunchResponse,
	mapQueueCountsResponse,
	mapReminderResponse,
	mapResendResponse,
	mapReminderToPayload,
	mapResendToPayload,
	mapTrackerSummaryResponse,
	normalizeSummaryParams,
	toSummaryQuery,
} from "./dealer-cycle.mappers";
import type {
	AuditCycleLaunchResponse,
	AuditCycleLaunchResult,
	AuditTrackerSummary,
	AuditTrackerSummaryParams,
	AuditTrackerSummaryResponse,
	CreateAuditCycleFormValues,
	ResendReportResponse,
	ResendReportResult,
	ResendReportVariables,
	ReviewQueueCounts,
	ReviewQueueCountsResponse,
	SendReminderResponse,
	SendReminderResult,
	SendReminderVariables,
} from "./dealer-cycle.types";

const API_SOURCE: AuditApiLogSource = "LIVE";

const BASE = "/dealer-audit";
const enc = encodeURIComponent;

export const cyclePaths = {
	launch: `${BASE}/cycles`,
	summary: `${BASE}/tracker/summary`,
	queueCounts: `${BASE}/review-queue/counts`,
	remind: `${BASE}/audits/remind`,
	resendReport: (auditId: string) =>
		`${BASE}/audits/${enc(auditId)}/report/resend`,
	reports: `${BASE}/reports`,
} as const;

type LogMeta = Omit<AuditApiLogEntry, "source" | "response" | "error">;

async function tracked<T>(meta: LogMeta, call: () => Promise<T>): Promise<T> {
	try {
		const response = await call();
		logAuditApi({ ...meta, source: API_SOURCE, response });
		return response;
	} catch (error) {
		logAuditApi({ ...meta, source: API_SOURCE, error });
		throw error;
	}
}

// ── Reads ─────────────────────────────────────────────────────────────

export interface DealerPageQuery {
	page: number;
	search: string;
	/** "" = all facility types. */
	facility: string;
	sortBy: "name" | "facility";
	sortOrder: "asc" | "desc";
}

export const DEALER_PAGE_SIZE = 10;

/** One page of dealers; the server searches and sorts. */
async function getDealerPage(query: DealerPageQuery, signal?: AbortSignal) {
	const url = `${BASE}/options/dealers`;
	const params = {
		page: query.page,
		page_size: DEALER_PAGE_SIZE,
		search: query.search.trim() || undefined,
		facility_type: query.facility || undefined,
		sort_by: query.sortBy,
		sort_order: query.sortOrder,
	};
	const body = await tracked(
		{ operation: "getDealerPage", method: "GET", url, params },
		() =>
			ServerAxios.get<{
				data: DealerAuditDealerOptionResponse[];
				meta: { total_items: number; total_pages: number };
			}>(url, { params, signal }).then((r) => r.data),
	);
	return {
		items: body.data.map(mapDealerOptionResponse),
		totalItems: body.meta.total_items,
		totalPages: Math.max(1, body.meta.total_pages),
	};
}

async function getTrackerSummary(
	rawParams: Partial<AuditTrackerSummaryParams>,
	signal?: AbortSignal,
): Promise<AuditTrackerSummary> {
	const params = normalizeSummaryParams(rawParams);
	const query = toSummaryQuery(params);
	const body = await tracked(
		{
			operation: "getTrackerSummary",
			method: "GET",
			url: cyclePaths.summary,
			params: query,
		},
		() =>
			ServerAxios.get<ApiEnvelope<AuditTrackerSummaryResponse>>(
				cyclePaths.summary,
				{
					params: query,
					signal,
				},
			).then((r) => r.data),
	);
	return mapTrackerSummaryResponse(body.data);
}

async function getQueueCounts(
	signal?: AbortSignal,
): Promise<ReviewQueueCounts> {
	const body = await tracked(
		{ operation: "getQueueCounts", method: "GET", url: cyclePaths.queueCounts },
		() =>
			ServerAxios.get<ApiEnvelope<ReviewQueueCountsResponse>>(
				cyclePaths.queueCounts,
				{
					signal,
				},
			).then((r) => r.data),
	);
	return mapQueueCountsResponse(body.data);
}

/**
 * Reviewer / approver / reports lists reuse the audit list endpoint with a
 * status filter, so there is no extra backend work for them.
 */
function getAuditsByStatus(
	params: Partial<DealerAuditListParams>,
	signal?: AbortSignal,
): Promise<PaginatedResult<DealerAuditListItem>> {
	return dealerAuditApi.getAudits(params, signal);
}

const ALL_PAGE_SIZE = 100;
const ALL_MAX_PAGES = 50; // safety stop: 5,000 audits

/** Walks every page of the audit list endpoint. */
async function getAllAudits(
	filters: Partial<DealerAuditListParams> = {},
): Promise<DealerAuditListItem[]> {
	const all: DealerAuditListItem[] = [];
	for (let page = 1; page <= ALL_MAX_PAGES; page += 1) {
		const result = await dealerAuditApi.getAudits({
			...filters,
			page,
			pageSize: ALL_PAGE_SIZE,
		});
		all.push(...result.items);
		if (page >= result.totalPages) break;
	}
	return all;
}

// ── Writes ────────────────────────────────────────────────────────────

/** One request creates every audit in the cycle (all-or-nothing on the server). */
async function launchCycle(
	values: CreateAuditCycleFormValues,
): Promise<AuditCycleLaunchResult> {
	const payload = mapFormToCreateCyclePayload(values);
	const body = await tracked(
		{
			operation: "launchCycle",
			method: "POST",
			url: cyclePaths.launch,
			payload,
		},
		() =>
			ServerAxios.post<ApiEnvelope<AuditCycleLaunchResponse>>(
				cyclePaths.launch,
				payload,
			).then((r) => r.data),
	);
	return mapLaunchResponse(body.data);
}

async function sendReminders(
	variables: SendReminderVariables,
): Promise<SendReminderResult> {
	const payload = mapReminderToPayload(variables);
	const body = await tracked(
		{
			operation: "sendReminders",
			method: "POST",
			url: cyclePaths.remind,
			payload,
		},
		() =>
			ServerAxios.post<ApiEnvelope<SendReminderResponse>>(
				cyclePaths.remind,
				payload,
			).then((r) => r.data),
	);
	return mapReminderResponse(body.data);
}

async function resendReport(
	variables: ResendReportVariables,
): Promise<ResendReportResult> {
	const url = cyclePaths.resendReport(variables.auditId);
	const payload = mapResendToPayload(variables);
	const body = await tracked(
		{ operation: "resendReport", method: "POST", url, payload },
		() =>
			ServerAxios.post<ApiEnvelope<ResendReportResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapResendResponse(body.data);
}

export const dealerCycleApi = {
	getDealerPage,
	getTrackerSummary,
	getQueueCounts,
	getAuditsByStatus,
	getAllAudits,
	launchCycle,
	sendReminders,
	resendReport,
};

export type DealerCycleApi = typeof dealerCycleApi;
