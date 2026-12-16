import { GuestAxios } from "../../../services/GuestAxios";
import { MEDICLAIM_BACKEND } from "../../medicalReimbursment/utils/mediclaimBackend.config";

import type { LiveEligibility } from "../../medicalReimbursment/types/reimbursementClaim.types";
import type {
	BillDateWindow,
	GradeEligibilityRow,
	MedicalClaimDetail,
	PastClaim,
	RetireeProfile,
	RetireeProfileInput,
} from "../../medicalReimbursment/types/medicalClaimListing.types";

import { matchesGuestView } from "./reimbursementClaim.types";
import type {
	ClaimFor,
	ReimbursementClaimListItem,
	ReimbursementClaimListParams,
	ReimbursementClaimListResponse,
} from "./reimbursementClaim.types";

const GUEST_URL = "/medi-claim/guest";

type ApiDataResponse<T> = {
	success: boolean;
	message?: string;
	data: T;
};

type ApiListResponse<T> = ApiDataResponse<T[]> & {
	total?: number;
	page_index?: number;
	page_size?: number;
};

export type RawGuestMedicalClaimRow = {
	id: string;
	referenceNumber: string;
	employeeName: string;
	ticketNumber?: string | null;
	status: string;
	claimCover?: "SELF" | "SPOUSE" | "BOTH" | null;
	totalClaimed?: number | string | null;
	totalApprovedAmount?: number | string | null;
	approvedBillCount?: number | null;
	rejectedBillCount?: number | null;
	billCount?: number | null;
	statusLabel?: string | null;
	isApproved?: boolean | null;
	remarks?: string | null;
	created_at: string;
	updated_at?: string | null;
	submittedAt?: string | null;
};

const toNumber = (value: unknown): number => {
	const parsed = Number(value ?? 0);
	return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * Maps the guest list. The current backend returns every claim (no `total`,
 * no search) — then search + pagination happen here.
 */
export const mapGuestListResponse = (
	body: ApiListResponse<RawGuestMedicalClaimRow> | undefined,
	params: ReimbursementClaimListParams,
): ReimbursementClaimListResponse => {
	const rawRows = Array.isArray(body?.data) ? body!.data : [];

	const items: ReimbursementClaimListItem[] = rawRows.map((row) => {
		const status = String(row.status ?? "")
			.trim()
			.toUpperCase();
		const billCount = row.billCount ?? 0;
		return {
			id: row.id,
			claimNumber: row.referenceNumber,
			status,
			totalClaimAmount: toNumber(row.totalClaimed),
			createdAt: row.created_at,
			updatedAt: row.updated_at ?? row.created_at,
			submittedAt: row.submittedAt ?? null,
			employeeName: row.employeeName,
			ticketNumber: row.ticketNumber ?? "",
			claimFor: (row.claimCover ?? "SELF") as ClaimFor,
			totalApprovedAmount: toNumber(row.totalApprovedAmount),
			approvedBillsLabel: billCount
				? `${row.approvedBillCount ?? 0} / ${billCount}`
				: "—",
			rejectedBillCount: row.rejectedBillCount ?? 0,
			statusLabel: row.statusLabel ?? undefined,
			isApproved:
				row.isApproved ?? (status === "APPROVED" || status === "CLOSED"),
			remarks: row.remarks?.trim() || "",
		};
	});

	// Server-side pagination: the API sends `total`. An older API returns
	// every claim with no `total` — then search + paginate here instead.
	if (typeof body?.total !== "number") {
		const search = params.search?.trim().toLowerCase();
		const filtered = items
			.filter((item) => matchesGuestView(item.status, params.view))
			.filter((item) =>
				!search ||
				[item.claimNumber, item.employeeName, item.ticketNumber].some(
					(value) => value?.toLowerCase().includes(search),
				),
			);
		const size = Math.max(params.pageSize, 1);
		const start = params.pageIndex * size;
		return {
			items: filtered.slice(start, start + size),
			pageIndex: params.pageIndex,
			pageSize: params.pageSize,
			total: filtered.length,
			totalPages: Math.max(1, Math.ceil(filtered.length / size)),
		};
	}

	const pageSize = body.page_size ?? params.pageSize;
	const total = body.total;

	return {
		items,
		pageIndex: body.page_index ?? params.pageIndex,
		pageSize,
		total,
		totalPages: Math.max(1, Math.ceil(total / Math.max(pageSize, 1))),
	};
};

/** Defaults for a new guest claim (identity + this FY's settled amount). */
export type GuestClaimProfile = {
	canCreate: boolean;
	/** Why a new claim can't be started (shown to the retiree). */
	reason?: string | null;
	employeeName?: string | null;
	ticketNumber?: string | null;
	grade?: string | null;
	location?: string | null;
	claimCover?: "SELF" | "SPOUSE" | "BOTH" | null;
	spouseName?: string | null;
	mobile?: string | null;
	email?: string | null;
	alreadySettled?: number | null;
	eligibleAmount?: number | null;
	/** Live cap / settled / on-hold numbers (same shape as on a claim GET). */
	liveEligibility?: LiveEligibility | null;
	/** MD grade: no limit; show past claims instead of a balance. */
	unlimited?: boolean;
	/** false → "Action required": complete My Profile first. */
	profileComplete?: boolean;
	billDateWindow?: BillDateWindow | null;
	pastClaims?: PastClaim[];
};

export const guestReimburseClaimApi = {
	getProfile: async (): Promise<GuestClaimProfile> => {
		const response = await GuestAxios.get<ApiDataResponse<GuestClaimProfile>>(
			`${GUEST_URL}/profile`,
		);
		return response.data?.data ?? { canCreate: false };
	},

	guestList: async (
		params: ReimbursementClaimListParams,
	): Promise<ReimbursementClaimListResponse> => {
		const response = await GuestAxios.get<
			ApiListResponse<RawGuestMedicalClaimRow>
		>(GUEST_URL, {
			params: {
				search: params.search?.trim() || undefined,
				view: params.view && params.view !== "all" ? params.view : undefined,
				page_index: params.pageIndex,
				page_size: params.pageSize,
			},
		});
		return mapGuestListResponse(response.data, params);
	},

	guestGetById: async (claimId: string): Promise<MedicalClaimDetail> => {
		const response = await GuestAxios.get<ApiDataResponse<MedicalClaimDetail>>(
			`${GUEST_URL}/${encodeURIComponent(claimId)}`,
		);
		return response.data.data;
	},

	listGrades: async (): Promise<GradeEligibilityRow[]> => {
		if (!MEDICLAIM_BACKEND.gradesEndpoint) return [];
		const response = await GuestAxios.get<
			ApiDataResponse<GradeEligibilityRow[]>
		>(`${GUEST_URL}/grades`);
		return Array.isArray(response.data?.data) ? response.data.data : [];
	},

	/** "My Profile": alternate contacts, address, spouse contacts. */
	getAccount: async (): Promise<RetireeProfile> => {
		const response = await GuestAxios.get<ApiDataResponse<RetireeProfile>>(
			`${GUEST_URL}/account`,
		);
		return response.data.data;
	},

	saveAccount: async (input: RetireeProfileInput): Promise<RetireeProfile> => {
		const response = await GuestAxios.put<ApiDataResponse<RetireeProfile>>(
			`${GUEST_URL}/account`,
			input,
		);
		return response.data.data;
	},

	/** Step 1 of a mobile change: OTP to the NEW number. */
	sendMobileOtp: async (mobile: string): Promise<string> => {
		const response = await GuestAxios.post<ApiDataResponse<unknown>>(
			`${GUEST_URL}/account/mobile/otp`,
			{ mobile },
		);
		return response.data.message ?? "OTP sent";
	},

	/** Step 2: verify the OTP; the new number becomes the login mobile. */
	changeMobile: async (mobile: string, otp: string): Promise<RetireeProfile> => {
		const response = await GuestAxios.put<ApiDataResponse<RetireeProfile>>(
			`${GUEST_URL}/account/mobile`,
			{ mobile, otp },
		);
		return response.data.data;
	},

	/** A logged-in retiree starts a new claim (POST /guest/submit). */
	createGuest: async (formData: FormData): Promise<MedicalClaimDetail> => {
		const response = await GuestAxios.post<ApiDataResponse<MedicalClaimDetail>>(
			`${GUEST_URL}/submit`,
			formData,
		);
		return response.data.data;
	},

	resubmitGuest: async (
		claimId: string,
		formData: FormData,
	): Promise<MedicalClaimDetail | undefined> => {
		const response = await GuestAxios.patch<
			ApiDataResponse<MedicalClaimDetail>
		>(`${GUEST_URL}/${encodeURIComponent(claimId)}/resubmit`, formData);
		return response.data?.data;
	},
};
