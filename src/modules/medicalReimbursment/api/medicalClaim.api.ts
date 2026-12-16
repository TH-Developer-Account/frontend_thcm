import { ServerAxios } from "../../../services/ServerAxios";

import type {
	GradeEligibilityRow,
	MedicalClaimDetail,
	MedicalClaimInitiationPayload,
	MedicalClaimListingApiResponse,
	MedicalClaimListingParams,
	MedicalClaimListingResult,
	MedicalClaimListItem,
	MedicalClaimMutationResponse,
	MedicalClaimReminderResult,
	MedicalClaimAccess,
	EscalationMember,
	EscalationTeam,
	EscalationTeamInput,
	ClaimDecisionPayload,
	ClaimDecisionResult,
	ReviewedBill,
} from "../types/medicalClaimListing.types";
import { createExportApi } from "../../../common/common.api";
import {
	MEDICLAIM_BACKEND,
	MEDICLAIM_MAX_PAGE_SIZE,
} from "../utils/mediclaimBackend.config";

const MEDICAL_CLAIM_URL = "/medi-claim";
const medicalExportApi = createExportApi(`${MEDICAL_CLAIM_URL}/export`, {
	enqueuePath: "",
});

type ApiDataResponse<T> = {
	success: boolean;
	message?: string;
	data: T;
};

export type PdfType = "MEDICAL_CLAIM";

type PdfUrlResponse = {
	success: boolean;
	url: string;
};

export type ApproveLineItemPayload = {
	id: string;
	/** "" / null / undefined → server approves the full claimed amount. */
	approvedClaimAmount?: string | number | null;
	remarks?: string | null;
};

/** One bill's remarks, as sent to the remarks endpoint. */
export type BillRemarksPayload = {
	id: string;
	remarks?: string | null;
};

type ListingPage = MedicalClaimListingResult;

/** The backend has its own "allClaims" tab (administrators only). */
const toBackendTab = (tab: MedicalClaimListingParams["tab"]): string => tab;

const fetchListingPage = async (
	params: MedicalClaimListingParams,
): Promise<ListingPage> => {
	const response = await ServerAxios.get<
		MedicalClaimListingApiResponse | MedicalClaimListItem[]
	>(MEDICAL_CLAIM_URL, {
		params: {
			tab: toBackendTab(params.tab),
			search: params.search?.trim() || undefined,
			...(MEDICLAIM_BACKEND.listingStatusFilter && params.status
				? { status: params.status }
				: {}),
			page_index: params.pageIndex,
			page_size: params.pageSize,
		},
	});

	const body = response.data;
	const rows = Array.isArray(body) ? body : (body.data ?? []);

	return {
		rows,
		totalCount: Array.isArray(body) ? rows.length : (body.total ?? rows.length),
		pageIndex: Array.isArray(body)
			? params.pageIndex
			: (body.page_index ?? params.pageIndex),
		pageSize: Array.isArray(body)
			? params.pageSize
			: (body.page_size ?? params.pageSize),
	};
};

/** Upper bound for the client-side status filter (100 rows per request). */
const CLIENT_FILTER_MAX_PAGES = 30;

/**
 * The backend ignores `status`, so fetch every row for this tab + search
 * (100 per request, newest first), filter here, then paginate here.
 */
const listWithClientStatusFilter = async (
	params: MedicalClaimListingParams,
	status: string,
): Promise<ListingPage> => {
	const all: MedicalClaimListItem[] = [];
	for (let page = 0; page < CLIENT_FILTER_MAX_PAGES; page += 1) {
		const result = await fetchListingPage({
			...params,
			status: undefined,
			pageIndex: page,
			pageSize: MEDICLAIM_MAX_PAGE_SIZE,
		});
		all.push(...result.rows);
		if (
			result.rows.length < MEDICLAIM_MAX_PAGE_SIZE ||
			all.length >= result.totalCount
		) {
			break;
		}
	}

	const filtered = all.filter(
		(row) => String(row.status ?? "").trim().toUpperCase() === status,
	);
	const size = Math.max(params.pageSize, 1);
	const start = params.pageIndex * size;

	return {
		rows: filtered.slice(start, start + size),
		totalCount: filtered.length,
		pageIndex: params.pageIndex,
		pageSize: params.pageSize,
	};
};

/**
 * Medical-claim-only endpoints live here. Workflow preview, assignment,
 * approval, clarification, activation, instance, and history calls belong to
 * modules/workflows/api/workflow.api.ts.
 */
export const medicalClaimApi = {
	listMedicalClaims: async (
		params: MedicalClaimListingParams,
	): Promise<MedicalClaimListingResult> => {
		const status = params.status?.trim().toUpperCase();
		if (status && !MEDICLAIM_BACKEND.listingStatusFilter) {
			return listWithClientStatusFilter(params, status);
		}
		return fetchListingPage(params);
	},

	/** Every row of a tab + search with one status (client-side filter). */
	listAllByStatus: async (
		params: Pick<MedicalClaimListingParams, "tab" | "search">,
		status: string,
	): Promise<MedicalClaimListItem[]> => {
		const result = await listWithClientStatusFilter(
			{ ...params, pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
			status.trim().toUpperCase(),
		);
		return result.rows;
	},

	getById: async (claimId: string): Promise<MedicalClaimDetail> => {
		const {
			data: { data },
		} = await ServerAxios.get<ApiDataResponse<MedicalClaimDetail>>(
			`${MEDICAL_CLAIM_URL}/${encodeURIComponent(claimId)}`,
		);
		return data;
	},

	listGrades: async (): Promise<GradeEligibilityRow[]> => {
		if (!MEDICLAIM_BACKEND.gradesEndpoint) return [];
		const {
			data: { data },
		} = await ServerAxios.get<ApiDataResponse<GradeEligibilityRow[]>>(
			`${MEDICAL_CLAIM_URL}/grades`,
		);
		return Array.isArray(data) ? data : [];
	},

	/** Returns the whole body (`{ success, message, data: claim }`). */
	initiate: async (
		payload: MedicalClaimInitiationPayload,
	): Promise<MedicalClaimMutationResponse> => {
		const { data } = await ServerAxios.post<MedicalClaimMutationResponse>(
			MEDICAL_CLAIM_URL,
			payload,
		);
		return data;
	},

	resendLink: async (claimId: string): Promise<MedicalClaimMutationResponse> => {
		const { data } = await ServerAxios.post<MedicalClaimMutationResponse>(
			`${MEDICAL_CLAIM_URL}/${encodeURIComponent(claimId)}/resend-link`,
		);
		return data;
	},

	close: async (claimId: string): Promise<MedicalClaimMutationResponse> => {
		const { data } = await ServerAxios.post<MedicalClaimMutationResponse>(
			`${MEDICAL_CLAIM_URL}/${encodeURIComponent(claimId)}/close`,
		);
		return data;
	},

	/**
	 * Approves one bill. Body: `{ bills: [{ billId, approvedClaimAmount }] }`;
	 * a missing amount → the server approves the full claimed amount. The
	 * server does not store remarks here (use saveLineItemRemarks) and returns
	 * no rows, so callers patch the cache from what they sent.
	 */
	approveLineItem: async (
		claimId: string,
		lineItem: ApproveLineItemPayload,
	): Promise<ReviewedBill | undefined> => {
		const raw = lineItem.approvedClaimAmount;
		const approvedClaimAmount =
			raw === null || raw === undefined || String(raw).trim() === ""
				? undefined
				: Number(raw);

		const { data: body } = await ServerAxios.patch<
			Partial<ApiDataResponse<ReviewedBill[]>>
		>(
			`${MEDICAL_CLAIM_URL}/${encodeURIComponent(claimId)}/bills/approved-amounts`,
			{ bills: [{ billId: lineItem.id, approvedClaimAmount }] },
		);
		return Array.isArray(body?.data) ? body.data[0] : undefined;
	},

	/** Reverses a line-item approval — only when the backend supports it. */
	unapproveLineItem: async (
		claimId: string,
		billId: string,
	): Promise<ReviewedBill | undefined> => {
		if (!MEDICLAIM_BACKEND.unapproveLineItem) {
			throw new Error(
				"Removing an approval isn't supported yet. Change the approved amount and approve again instead.",
			);
		}
		const { data: body } = await ServerAxios.patch<
			Partial<ApiDataResponse<ReviewedBill[]>>
		>(
			`${MEDICAL_CLAIM_URL}/${encodeURIComponent(claimId)}/bills/approved-amounts`,
			{ bills: [{ billId, approved: false }] },
		);
		return Array.isArray(body?.data) ? body.data[0] : undefined;
	},

	/** Saves one bill's remarks. Prefer saveBillRemarks for several bills. */
	saveLineItemRemarks: async (
		claimId: string,
		lineItem: BillRemarksPayload,
	): Promise<void> => {
		await ServerAxios.patch(
			`${MEDICAL_CLAIM_URL}/${encodeURIComponent(claimId)}/bills/remarks`,
			{
				bills: [{ billId: lineItem.id, remarks: lineItem.remarks?.trim() ?? null }],
			},
		);
	},

	/**
	 * Saves the remarks of several bills in ONE request — used by the remarks
	 * auto-save and by the flush before Approve / Send for Clarification.
	 * An empty remark is sent as null, which clears it on the server.
	 */
	saveBillRemarks: async (
		claimId: string,
		items: BillRemarksPayload[],
	): Promise<void> => {
		if (items.length === 0) return;
		await ServerAxios.patch(
			`${MEDICAL_CLAIM_URL}/${encodeURIComponent(claimId)}/bills/remarks`,
			{
				bills: items.map((item) => ({
					billId: item.id,
					remarks: item.remarks?.trim() || null,
				})),
			},
		);
	},

	/**
	 * Approver / TCS: every line decision + the claim-level action in ONE
	 * request. Per-line approve / reject is kept on screen until this call.
	 */
	decide: async (
		claimId: string,
		payload: ClaimDecisionPayload,
	): Promise<ClaimDecisionResult> => {
		const { data } = await ServerAxios.post<ApiDataResponse<ClaimDecisionResult>>(
			`${MEDICAL_CLAIM_URL}/${encodeURIComponent(claimId)}/decision`,
			payload,
		);
		return data.data;
	},

	/** Administrators: remind whoever the claim is waiting on (expedite). */
	/** What the logged-in user can oversee (administrator / escalation team). */
	getMyAccess: async (): Promise<MedicalClaimAccess> => {
		const { data } = await ServerAxios.get<ApiDataResponse<MedicalClaimAccess>>(
			`${MEDICAL_CLAIM_URL}/me/access`,
		);
		return data.data;
	},

	getEscalationTeam: async (): Promise<EscalationTeam> => {
		const { data } = await ServerAxios.get<ApiDataResponse<EscalationTeam>>(
			`${MEDICAL_CLAIM_URL}/settings/escalation-team`,
		);
		return data.data;
	},

	saveEscalationTeam: async (input: EscalationTeamInput): Promise<EscalationTeam> => {
		const { data } = await ServerAxios.put<ApiDataResponse<EscalationTeam>>(
			`${MEDICAL_CLAIM_URL}/settings/escalation-team`,
			input,
		);
		return data.data;
	},

	searchEscalationCandidates: async (search: string): Promise<EscalationMember[]> => {
		const { data } = await ServerAxios.get<ApiDataResponse<EscalationMember[]>>(
			`${MEDICAL_CLAIM_URL}/settings/escalation-team/candidates`,
			{ params: { search: search.trim() || undefined } },
		);
		return data.data ?? [];
	},

	remind: async (claimId: string): Promise<MedicalClaimReminderResult> => {
		const { data } = await ServerAxios.post<
			ApiDataResponse<MedicalClaimReminderResult>
		>(`${MEDICAL_CLAIM_URL}/${encodeURIComponent(claimId)}/remind`);
		return data.data;
	},

	getPdfUrl: async (type: PdfType, claimId: string): Promise<string> => {
		const {
			data: { url },
		} = await ServerAxios.get<PdfUrlResponse>(
			`/pdf/${type}/${encodeURIComponent(claimId)}/url`,
		);
		return url;
	},

	// --- Export (shared factory) ---
	enqueueListingExport: <T extends { tab: MedicalClaimListingParams["tab"] }>(params: T) =>
		medicalExportApi.enqueueBulkExport({ ...params, tab: toBackendTab(params.tab) }),
	getExportStatus: medicalExportApi.getExportStatus,
	downloadExportFile: medicalExportApi.downloadExportFile,

	exportOne: async (claimId: string): Promise<Blob> => {
		const { data } = await ServerAxios.get<Blob>(
			`${MEDICAL_CLAIM_URL}/export/${encodeURIComponent(claimId)}`,
			{ responseType: "blob" },
		);
		return data;
	},
};
