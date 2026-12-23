// modules/audit/dealerAudit/dealer-audit.api.ts
//
// Dealer Audit HTTP operations. Typed in, typed (domain) out. No toasts,
// navigation or cache updates here — hooks own those.
//
// Every function calls the backend through ServerAxios. Each call prints its
// params / payload / response to the browser console in development
// (see shared/audit-api-log.ts). To change a route, edit `auditPaths`.

import { ServerAxios } from "../../../../services/ServerAxios";
import { logAuditApi } from "../../shared/audit-api-log";
import type {
	AuditApiLogEntry,
	AuditApiLogSource,
} from "../../shared/audit-api-log";
import {
	mapAuditListResponse,
	mapChecklistItemResponse,
	mapChecklistResponse,
	mapDealerAuditResponse,
	mapDealerOptionResponse,
	mapEvidenceResponse,
	mapFormToSaveItemPayload,
	mapHistoryEntryResponse,
	mapPhotoToUploadMeta,
	mapReAuditToPayload,
	mapReassignToPayload,
	mapReportResponse,
	mapReviewFormToPayload,
	mapReviewerOptionResponse,
	mapSaveAuditItemResponse,
	normalizeAuditListParams,
	toAuditListQuery,
} from "../utils/dealer-audit.mappers.ts";
import type {
	ApiEnvelope,
	ApiPaginatedEnvelope,
	ApproveAuditPayload,
	ApproveAuditVariables,
	BulkDecisionItem,
	BulkDecisionSummary,
	DealerUserGroup,
	DealerUserGroupResponse,
	AuditVersionVariables,
	DealerAudit,
	DealerAuditChecklist,
	DealerAuditChecklistItem,
	DealerAuditChecklistItemResponse,
	DealerAuditChecklistResponse,
	DealerAuditDealerOption,
	DealerAuditDealerOptionResponse,
	DealerAuditEvidence,
	DealerAuditEvidenceResponse,
	DealerAuditHistoryEntry,
	DealerAuditHistoryEntryResponse,
	DealerAuditListItem,
	DealerAuditListItemResponse,
	DealerAuditListParams,
	DealerAuditReport,
	DealerAuditReportResponse,
	DealerAuditResponse,
	DealerAuditReviewerOption,
	DealerAuditReviewerOptionResponse,
	PaginatedResult,
	RaiseClarificationPayload,
	RaiseClarificationVariables,
	ReAuditVariables,
	ChangeDueDateVariables,
	ReassignReviewerVariables,
	RejectAuditPayload,
	RejectAuditVariables,
	RespondToClarificationPayload,
	RespondToClarificationVariables,
	ReviewAuditItemVariables,
	SaveAuditItemResponse,
	SaveAuditItemResult,
	SaveAuditItemVariables,
	SubmitAuditPayload,
	SubmitReviewPayload,
	UploadEvidenceVariables,
} from "../types/dealer-audit.types.ts";

const API_SOURCE: AuditApiLogSource = "LIVE";

const BASE = "/dealer-audit/audits";
const enc = encodeURIComponent;

/** Route table — change a path here if the backend differs. */
export const auditPaths = {
	list: BASE,
	detail: (auditId: string) => `${BASE}/${enc(auditId)}`,
	checklist: (auditId: string) => `${BASE}/${enc(auditId)}/checklist`,
	item: (auditId: string, itemId: string) =>
		`${BASE}/${enc(auditId)}/items/${enc(itemId)}`,
	reviewItem: (auditId: string, itemId: string) =>
		`${BASE}/${enc(auditId)}/items/${enc(itemId)}/review`,
	evidence: (auditId: string) => `${BASE}/${enc(auditId)}/evidence`,
	evidenceById: (auditId: string, evidenceId: string) =>
		`${BASE}/${enc(auditId)}/evidence/${enc(evidenceId)}`,
	submit: (auditId: string) => `${BASE}/${enc(auditId)}/submit`,
	startReview: (auditId: string) => `${BASE}/${enc(auditId)}/review/start`,
	submitReview: (auditId: string) => `${BASE}/${enc(auditId)}/review/submit`,
	clarifications: (auditId: string) => `${BASE}/${enc(auditId)}/clarifications`,
	clarificationResponse: (auditId: string) =>
		`${BASE}/${enc(auditId)}/clarifications/respond`,
	generateReport: (auditId: string) =>
		`${BASE}/${enc(auditId)}/report/generate`,
	sendForApproval: (auditId: string) =>
		`${BASE}/${enc(auditId)}/send-for-approval`,
	approve: (auditId: string) => `${BASE}/${enc(auditId)}/approve`,
	reject: (auditId: string) => `${BASE}/${enc(auditId)}/reject`,
	bulkApprove: `${BASE}/bulk/approve`,
	bulkReject: `${BASE}/bulk/reject`,
	reassign: (auditId: string) => `${BASE}/${enc(auditId)}/reassign`,
	reAudit: (auditId: string) => `${BASE}/${enc(auditId)}/re-audit`,
	dueDate: (auditId: string) => `${BASE}/${enc(auditId)}/due-date`,
	history: (auditId: string) => `${BASE}/${enc(auditId)}/history`,
	report: (auditId: string) => `${BASE}/${enc(auditId)}/report`,
	dealerOptions: "/dealer-audit/options/dealers",
	zones: "/dealer-audit/zones",
	myAccess: "/dealer-audit/me/access",
	dealerUsers: "/dealer-audit/dealer-users",
	reviewerOptions: "/dealer-audit/options/reviewers",
} as const;

type LogMeta = Omit<AuditApiLogEntry, "source" | "response" | "error">;

/** Runs one call and prints its payload + response (or error) in dev. */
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

async function getAudits(
	rawParams: Partial<DealerAuditListParams>,
	signal?: AbortSignal,
): Promise<PaginatedResult<DealerAuditListItem>> {
	const params = normalizeAuditListParams(rawParams);
	const query = toAuditListQuery(params);
	const body = await tracked(
		{
			operation: "getAudits",
			method: "GET",
			url: auditPaths.list,
			params: query,
		},
		() =>
			ServerAxios.get<ApiPaginatedEnvelope<DealerAuditListItemResponse>>(
				auditPaths.list,
				{
					params: query,
					signal,
				},
			).then((r) => r.data),
	);
	return mapAuditListResponse(body);
}

async function getAudit(
	auditId: string,
	signal?: AbortSignal,
): Promise<DealerAudit> {
	const url = auditPaths.detail(auditId);
	const body = await tracked(
		{ operation: "getAudit", method: "GET", url },
		() =>
			ServerAxios.get<ApiEnvelope<DealerAuditResponse>>(url, { signal }).then(
				(r) => r.data,
			),
	);
	return mapDealerAuditResponse(body.data);
}

async function getChecklist(
	auditId: string,
	signal?: AbortSignal,
): Promise<DealerAuditChecklist> {
	const url = auditPaths.checklist(auditId);
	const body = await tracked(
		{ operation: "getChecklist", method: "GET", url },
		() =>
			ServerAxios.get<ApiEnvelope<DealerAuditChecklistResponse>>(url, {
				signal,
			}).then((r) => r.data),
	);
	return mapChecklistResponse(body.data);
}

async function getAuditHistory(
	auditId: string,
	signal?: AbortSignal,
): Promise<DealerAuditHistoryEntry[]> {
	const url = auditPaths.history(auditId);
	const body = await tracked(
		{ operation: "getAuditHistory", method: "GET", url },
		() =>
			ServerAxios.get<ApiEnvelope<DealerAuditHistoryEntryResponse[]>>(url, {
				signal,
			}).then((r) => r.data),
	);
	return (body.data ?? []).map(mapHistoryEntryResponse);
}

async function getAuditReport(
	auditId: string,
	signal?: AbortSignal,
): Promise<DealerAuditReport> {
	const url = auditPaths.report(auditId);
	const body = await tracked(
		{ operation: "getAuditReport", method: "GET", url },
		() =>
			ServerAxios.get<ApiEnvelope<DealerAuditReportResponse>>(url, {
				signal,
			}).then((r) => r.data),
	);
	return mapReportResponse(body.data);
}

/** Zone names for the zone filter. */
async function getZones(signal?: AbortSignal): Promise<string[]> {
	const body = await tracked(
		{ operation: "getZones", method: "GET", url: auditPaths.zones },
		() =>
			ServerAxios.get<ApiEnvelope<string[]>>(auditPaths.zones, { signal }).then(
				(r) => r.data,
			),
	);
	return body.data ?? [];
}

/** Whether the signed-in user is on an approval chain (shows Approvals). */
async function getMyAccess(
	signal?: AbortSignal,
): Promise<{ isApprover: boolean }> {
	const body = await tracked(
		{ operation: "getMyAccess", method: "GET", url: auditPaths.myAccess },
		() =>
			ServerAxios.get<ApiEnvelope<{ isApprover: boolean }>>(
				auditPaths.myAccess,
				{ signal },
			).then((r) => r.data),
	);
	return { isApprover: body.data?.isApprover === true };
}

/** Dealer users grouped by dealership. Read-only. */
async function getDealerUsers(signal?: AbortSignal): Promise<DealerUserGroup[]> {
	const body = await tracked(
		{ operation: "getDealerUsers", method: "GET", url: auditPaths.dealerUsers },
		() =>
			ServerAxios.get<ApiEnvelope<DealerUserGroupResponse[]>>(
				auditPaths.dealerUsers,
				{ signal },
			).then((r) => r.data),
	);
	return (body.data ?? []).map((group) => ({
		businessPartnerId: group.business_partner_id,
		dealerName: group.dealer_name,
		dealerCode: group.dealer_code,
		zone: group.zone,
		officeType: group.office_type,
		users: group.users.map((user) => ({
			id: user.id,
			name: user.name,
			email: user.email,
			phone: user.phone,
		})),
	}));
}

async function getDealerOptions(
	signal?: AbortSignal,
): Promise<DealerAuditDealerOption[]> {
	const body = await tracked(
		{
			operation: "getDealerOptions",
			method: "GET",
			url: auditPaths.dealerOptions,
		},
		() =>
			ServerAxios.get<ApiEnvelope<DealerAuditDealerOptionResponse[]>>(
				auditPaths.dealerOptions,
				{ signal },
			).then((r) => r.data),
	);
	return (body.data ?? []).map(mapDealerOptionResponse);
}

async function getReviewerOptions(
	signal?: AbortSignal,
): Promise<DealerAuditReviewerOption[]> {
	const body = await tracked(
		{
			operation: "getReviewerOptions",
			method: "GET",
			url: auditPaths.reviewerOptions,
		},
		() =>
			ServerAxios.get<ApiEnvelope<DealerAuditReviewerOptionResponse[]>>(
				auditPaths.reviewerOptions,
				{ signal },
			).then((r) => r.data),
	);
	return (body.data ?? []).map(mapReviewerOptionResponse);
}

// ── Admin: create / assign / re-audit ─────────────────────────────────

async function reAudit(variables: ReAuditVariables): Promise<DealerAudit> {
	const url = auditPaths.reAudit(variables.auditId);
	const payload = mapReAuditToPayload(variables);
	const body = await tracked(
		{ operation: "reAudit", method: "POST", url, payload },
		() =>
			ServerAxios.post<ApiEnvelope<DealerAuditResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapDealerAuditResponse(body.data);
}

async function changeDueDate(
	variables: ChangeDueDateVariables,
): Promise<DealerAudit> {
	const url = auditPaths.dueDate(variables.auditId);
	const payload = {
		reason: variables.reason.trim(),
		due_date: variables.dueDate,
	};
	const body = await tracked(
		{ operation: "changeDueDate", method: "POST", url, payload },
		() =>
			ServerAxios.post<ApiEnvelope<DealerAuditResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapDealerAuditResponse(body.data);
}

async function reassignReviewer(
	variables: ReassignReviewerVariables,
): Promise<DealerAudit> {
	const url = auditPaths.reassign(variables.auditId);
	const payload = mapReassignToPayload(variables);
	const body = await tracked(
		{ operation: "reassignReviewer", method: "POST", url, payload },
		() =>
			ServerAxios.post<ApiEnvelope<DealerAuditResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapDealerAuditResponse(body.data);
}

// ── Dealer: self-assessment ───────────────────────────────────────────

async function saveAuditItem(
	variables: SaveAuditItemVariables,
): Promise<SaveAuditItemResult> {
	const url = auditPaths.item(variables.auditId, variables.itemId);
	const payload = mapFormToSaveItemPayload(
		variables.values,
		variables.markComplete,
	);
	const body = await tracked(
		{ operation: "saveAuditItem", method: "PUT", url, payload },
		() =>
			ServerAxios.put<ApiEnvelope<SaveAuditItemResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapSaveAuditItemResponse(body.data);
}

async function uploadEvidence(
	variables: UploadEvidenceVariables,
): Promise<DealerAuditEvidence> {
	const { auditId, itemId, photo, onProgress } = variables;
	const meta = mapPhotoToUploadMeta(itemId, photo);
	// Location is mandatory — never send evidence without it.
	if (!meta) throw new Error("Evidence location is missing.");

	const url = auditPaths.evidence(auditId);
	const body = await tracked(
		{
			operation: "uploadEvidence",
			method: "POST",
			url,
			// File contents are never logged; only its descriptor.
			payload: { ...meta, file: photo.file },
		},
		() => {
			if (!photo.file) throw new Error("Evidence file is missing.");
			const form = new FormData();
			form.append("file", photo.file, photo.name);
			form.append("item_id", meta.item_id);
			form.append("latitude", String(meta.latitude));
			form.append("longitude", String(meta.longitude));
			if (meta.accuracy_m !== null)
				form.append("accuracy_m", String(meta.accuracy_m));
			form.append("captured_at", meta.captured_at);
			return ServerAxios.post<ApiEnvelope<DealerAuditEvidenceResponse>>(
				url,
				form,
				{
					onUploadProgress: (event) => {
						if (event.total)
							onProgress?.(Math.round((event.loaded / event.total) * 100));
					},
				},
			).then((r) => r.data);
		},
	);
	return mapEvidenceResponse(body.data);
}

async function deleteEvidence(variables: {
	auditId: string;
	itemId: string;
	evidenceId: string;
}): Promise<void> {
	const url = auditPaths.evidenceById(variables.auditId, variables.evidenceId);
	const params = { item_id: variables.itemId };
	await tracked(
		{ operation: "deleteEvidence", method: "DELETE", url, params },
		() =>
			ServerAxios.delete<ApiEnvelope<null>>(url, { params }).then(
				(r) => r.data,
			),
	);
}

async function submitAudit(
	variables: AuditVersionVariables,
): Promise<DealerAudit> {
	const url = auditPaths.submit(variables.auditId);
	const payload: SubmitAuditPayload = { version: variables.version };
	const body = await tracked(
		{ operation: "submitAudit", method: "POST", url, payload },
		() =>
			ServerAxios.post<ApiEnvelope<DealerAuditResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapDealerAuditResponse(body.data);
}

async function respondToClarification(
	variables: RespondToClarificationVariables,
): Promise<DealerAuditChecklistItem> {
	const url = auditPaths.clarificationResponse(variables.auditId);
	const payload: RespondToClarificationPayload = {
		item_id: variables.itemId,
		response: variables.response.trim(),
	};
	const body = await tracked(
		{ operation: "respondToClarification", method: "POST", url, payload },
		() =>
			ServerAxios.post<ApiEnvelope<DealerAuditChecklistItemResponse>>(
				url,
				payload,
			).then((r) => r.data),
	);
	return mapChecklistItemResponse(body.data);
}

// ── Reviewer ──────────────────────────────────────────────────────────

async function startReview(auditId: string): Promise<DealerAudit> {
	const url = auditPaths.startReview(auditId);
	const body = await tracked(
		{ operation: "startReview", method: "POST", url },
		() =>
			ServerAxios.post<ApiEnvelope<DealerAuditResponse>>(url).then(
				(r) => r.data,
			),
	);
	return mapDealerAuditResponse(body.data);
}

async function reviewAuditItem(
	variables: ReviewAuditItemVariables & { selfScore: number | null },
): Promise<SaveAuditItemResult> {
	const url = auditPaths.reviewItem(variables.auditId, variables.itemId);
	const payload = mapReviewFormToPayload(variables.values, variables.selfScore);
	const body = await tracked(
		{ operation: "reviewAuditItem", method: "PUT", url, payload },
		() =>
			ServerAxios.put<ApiEnvelope<SaveAuditItemResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapSaveAuditItemResponse(body.data);
}

async function raiseClarification(
	variables: RaiseClarificationVariables,
): Promise<DealerAudit> {
	const url = auditPaths.clarifications(variables.auditId);
	const payload: RaiseClarificationPayload = {
		item_ids: variables.itemIds,
		remarks: variables.remarks.trim(),
		version: variables.version,
	};
	const body = await tracked(
		{ operation: "raiseClarification", method: "POST", url, payload },
		() =>
			ServerAxios.post<ApiEnvelope<DealerAuditResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapDealerAuditResponse(body.data);
}

async function submitReview(
	variables: AuditVersionVariables,
): Promise<DealerAudit> {
	const url = auditPaths.submitReview(variables.auditId);
	const payload: SubmitReviewPayload = { version: variables.version };
	const body = await tracked(
		{ operation: "submitReview", method: "POST", url, payload },
		() =>
			ServerAxios.post<ApiEnvelope<DealerAuditResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapDealerAuditResponse(body.data);
}

// ── Approver ──────────────────────────────────────────────────────────

async function approveAudit(
	variables: ApproveAuditVariables,
): Promise<DealerAudit> {
	const url = auditPaths.approve(variables.auditId);
	const payload: ApproveAuditPayload = {
		remarks: variables.remarks.trim(),
		version: variables.version,
	};
	const body = await tracked(
		{ operation: "approveAudit", method: "POST", url, payload },
		() =>
			ServerAxios.post<ApiEnvelope<DealerAuditResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapDealerAuditResponse(body.data);
}

async function rejectAudit(
	variables: RejectAuditVariables,
): Promise<DealerAudit> {
	const url = auditPaths.reject(variables.auditId);
	const payload: RejectAuditPayload = {
		reason: variables.reason.trim(),
		version: variables.version,
	};
	const body = await tracked(
		{ operation: "rejectAudit", method: "POST", url, payload },
		() =>
			ServerAxios.post<ApiEnvelope<DealerAuditResponse>>(url, payload).then(
				(r) => r.data,
			),
	);
	return mapDealerAuditResponse(body.data);
}

// ── Bulk approver decisions ───────────────────────────────────────────

/** Approve or reject many audits. The backend decides each one in turn and reports each result. */
async function decideAuditsInBulk(
	action: "approve" | "reject",
	items: BulkDecisionItem[],
): Promise<BulkDecisionSummary> {
	const url =
		action === "approve" ? auditPaths.bulkApprove : auditPaths.bulkReject;
	const payload = {
		items: items.map((item) =>
			action === "approve"
				? { auditId: item.auditId, remarks: item.remarks.trim() }
				: { auditId: item.auditId, reason: item.remarks.trim() },
		),
	};
	const body = await tracked(
		{
			operation: action === "approve" ? "approveAuditsInBulk" : "rejectAuditsInBulk",
			method: "POST",
			url,
			payload,
		},
		() =>
			ServerAxios.post<ApiEnvelope<BulkDecisionSummary>>(url, payload).then(
				(r) => r.data,
			),
	);
	return body.data;
}

/** Body-less workflow step that returns the updated audit. */
async function postTransition(
	operation: string,
	url: string,
): Promise<DealerAudit> {
	const body = await tracked({ operation, method: "POST", url }, () =>
		ServerAxios.post<ApiEnvelope<DealerAuditResponse>>(url).then((r) => r.data),
	);
	return mapDealerAuditResponse(body.data);
}

const generateReport = (auditId: string) =>
	postTransition("generateReport", auditPaths.generateReport(auditId));

const sendForApproval = (auditId: string) =>
	postTransition("sendForApproval", auditPaths.sendForApproval(auditId));

export const dealerAuditApi = {
	generateReport,
	sendForApproval,
	getAudits,
	getAudit,
	getChecklist,
	getAuditHistory,
	getAuditReport,
	getDealerOptions,
	getReviewerOptions,
	reAudit,
	changeDueDate,
	reassignReviewer,
	saveAuditItem,
	uploadEvidence,
	deleteEvidence,
	submitAudit,
	respondToClarification,
	startReview,
	reviewAuditItem,
	raiseClarification,
	submitReview,
	approveAudit,
	rejectAudit,
	decideAuditsInBulk,
	getZones,
	getMyAccess,
	getDealerUsers,
};

export type DealerAuditApi = typeof dealerAuditApi;
