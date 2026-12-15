import { ServerAxios } from "../../../services/ServerAxios";

import type { YearEndInfo } from "../types/yearEnd.types";
import type {
	EnrollmentFormValues,
	EnrollmentImportResult,
	EnrollmentListParams,
	EnrollmentListResult,
	EnrollmentRow,
	EnrollmentTabCounts,
	InitiateAllPreview,
	InitiateAllProgress,
	InitiateAllStart,
} from "../types/medicalEnrollment.types";

const ENROLLMENT_URL = "/medi-claim/enrollments";

type ListApiResponse = {
	success: boolean;
	data: EnrollmentRow[];
	total: number;
	counts: EnrollmentTabCounts;
	page_index: number;
	page_size: number;
	currentFinancialYear: number;
	yearEnd?: YearEndInfo | null;
};

type OneApiResponse = {
	success: boolean;
	message?: string;
	/** Add returns the new id; edit returns the row; initiate returns the claim. */
	id?: string;
	data?: unknown;
	warnings?: string[];
};

/** Empty text becomes null so the server clears the field. */
const orNull = (value: string): string | null => {
	const trimmed = value.trim();
	return trimmed ? trimmed : null;
};

const toBody = (values: EnrollmentFormValues) => ({
	ticketNumber: values.ticketNumber.trim(),
	employeeName: values.employeeName.trim(),
	email: orNull(values.email),
	mobile: orNull(values.mobile),
	grade: orNull(values.grade),
	location: orNull(values.location),
	// The server reads this as YES / NO text.
	spouseCovered: values.spouseCovered ? "YES" : "NO",
	spouseName: values.spouseCovered ? orNull(values.spouseName) : null,
	premiumAmount: orNull(values.premiumAmount),
	spousePremiumAmount: values.spouseCovered
		? orNull(values.spousePremiumAmount)
		: null,
});

export const medicalEnrollmentApi = {
	list: async (params: EnrollmentListParams): Promise<EnrollmentListResult> => {
		const { data } = await ServerAxios.get<ListApiResponse>(ENROLLMENT_URL, {
			params: {
				fy: params.financialYear ?? undefined,
				tab: params.tab,
				search: params.search?.trim() || undefined,
				page_index: params.pageIndex,
				page_size: params.pageSize,
			},
		});
		return {
			rows: data.data ?? [],
			totalCount: data.total ?? 0,
			counts: data.counts,
			currentFinancialYear: data.currentFinancialYear,
			yearEnd: data.yearEnd ?? null,
		};
	},

	/** Synchronous: the server checks every row and replies with a report. */
	importList: async (
		file: File,
		financialYear: number,
	): Promise<EnrollmentImportResult> => {
		const formData = new FormData();
		formData.append("file", file);
		formData.append("financialYear", String(financialYear));
		const { data } = await ServerAxios.post<EnrollmentImportResult>(
			`${ENROLLMENT_URL}/import`,
			formData,
			{ headers: { "Content-Type": "multipart/form-data" } },
		);
		return data;
	},

	create: async (
		values: EnrollmentFormValues,
		financialYear: number,
	): Promise<OneApiResponse> => {
		const { data } = await ServerAxios.post<OneApiResponse>(ENROLLMENT_URL, {
			...toBody(values),
			financialYear,
		});
		return data;
	},

	update: async (
		id: string,
		values: EnrollmentFormValues,
	): Promise<OneApiResponse> => {
		const { data } = await ServerAxios.patch<OneApiResponse>(
			`${ENROLLMENT_URL}/${id}`,
			toBody(values),
		);
		return data;
	},

	/** Administrators only: correct a locked email / mobile, with a reason. */
	changeContact: async (
		id: string,
		body: { email?: string; mobile?: string; reason: string },
	): Promise<OneApiResponse> => {
		const { data } = await ServerAxios.post<OneApiResponse>(
			`${ENROLLMENT_URL}/${id}/contact`,
			body,
		);
		return data;
	},

	initiateOne: async (
		id: string,
		options?: { allowAdditional?: boolean },
	): Promise<OneApiResponse> => {
		const { data } = await ServerAxios.post<OneApiResponse>(
			`${ENROLLMENT_URL}/${id}/initiate`,
			{ allowAdditional: options?.allowAdditional ?? false },
		);
		return data;
	},

	previewInitiateAll: async (
		financialYear: number,
	): Promise<InitiateAllPreview> => {
		const { data } = await ServerAxios.get<{
			success: boolean;
			data: InitiateAllPreview;
		}>(`${ENROLLMENT_URL}/initiate-all/preview`, {
			params: { fy: financialYear },
		});
		return data.data;
	},

	startInitiateAll: async (
		financialYear: number,
	): Promise<InitiateAllStart> => {
		const { data } = await ServerAxios.post<InitiateAllStart>(
			`${ENROLLMENT_URL}/initiate-all`,
			{ financialYear },
		);
		return data;
	},

	getInitiateAllStatus: async (jobId: string): Promise<InitiateAllProgress> => {
		const { data } = await ServerAxios.get<{
			status: InitiateAllProgress["status"];
			progress?: {
				totalRows?: number;
				processedRows?: number;
				failedRows?: number;
			};
			errors?: InitiateAllProgress["errors"];
			failedReason?: string;
		}>(`${ENROLLMENT_URL}/initiate-all/${encodeURIComponent(jobId)}`);
		return {
			status: data.status,
			totalRows: data.progress?.totalRows ?? 0,
			processedRows: data.progress?.processedRows ?? 0,
			failedRows: data.progress?.failedRows ?? 0,
			errors: data.errors ?? [],
			failedReason: data.failedReason,
		};
	},
};
