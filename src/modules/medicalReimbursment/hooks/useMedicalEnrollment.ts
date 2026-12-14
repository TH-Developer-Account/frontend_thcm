import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";

import { medicalEnrollmentApi } from "../api/medicalEnrollment.api";
import { invalidateMedicalClaims } from "./useMedicalClaimMutations";
import { useDebouncedValue } from "./useDebouncedValue";
import { useToast } from "../../../context/Auth/AuthContext";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import {
	parseEnrollmentFile,
	MAX_ENROLLMENT_ROWS,
} from "../helpers/enrollmentImport.parser";
import type {
	EnrollmentFormErrors,
	EnrollmentFormValues,
	EnrollmentImportResult,
	EnrollmentListParams,
	EnrollmentListTab,
	EnrollmentRow,
	InitiateAllProgress,
	ParsedEnrollmentFile,
} from "../types/medicalEnrollment.types";
import type { FileUploadValue } from "../../../components/ui/FileUpload/fileUpload.types";

export const enrollmentKeys = {
	all: ["medical-enrollments"] as const,
	lists: () => [...enrollmentKeys.all, "list"] as const,
	preview: (financialYear: number) =>
		[...enrollmentKeys.all, "initiate-all-preview", financialYear] as const,
};

const DEFAULT_PAGE_SIZE = 10;
const POLL_INTERVAL_MS = 2000;

/** "2026" -> "2026-27" */
export const financialYearLabel = (startYear: number): string =>
	`${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

/** Years HR can pick: last year, this year, next year. Matches the server. */
export const financialYearOptions = (current: number) =>
	[current - 1, current, current + 1].map((year) => ({
		value: year,
		label: `FY ${financialYearLabel(year)}`,
	}));

const invalidateEnrollments = (
	queryClient: ReturnType<typeof useQueryClient>,
) => {
	void queryClient.invalidateQueries({ queryKey: enrollmentKeys.all });
};

/* -------------------------------------------------------------------------- */
/* List                                                                        */
/* -------------------------------------------------------------------------- */

export const useMedicalEnrollmentListing = () => {
	const [financialYear, setFinancialYear] = useState<number | null>(null);
	const [tab, setTab] = useState<EnrollmentListTab>("all");
	const [search, setSearch] = useState("");
	const [pageIndex, setPageIndex] = useState(0);
	const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
	const debouncedSearch = useDebouncedValue(search.trim());

	// null = "the current year": the first request omits the year and the
	// server answers with it (currentFinancialYear).
	const params = useMemo<EnrollmentListParams>(
		() => ({
			financialYear: financialYear ?? undefined,
			tab,
			search: debouncedSearch || undefined,
			pageIndex,
			pageSize,
		}),
		[debouncedSearch, financialYear, pageIndex, pageSize, tab],
	);

	const query = useQuery({
		queryKey: [...enrollmentKeys.lists(), params],
		queryFn: () => medicalEnrollmentApi.list(params),
		placeholderData: keepPreviousData,
		staleTime: 15_000,
		refetchOnWindowFocus: false,
		retry: 1,
	});

	const currentFinancialYear = query.data?.currentFinancialYear ?? null;
	const selectedYear = financialYear ?? currentFinancialYear;

	const totalCount = query.data?.totalCount ?? 0;
	const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));

	useEffect(() => {
		setPageIndex(0);
	}, [debouncedSearch]);

	useEffect(() => {
		const last = Math.max(0, pageCount - 1);
		if (!query.isFetching && pageIndex > last) setPageIndex(last);
	}, [pageCount, pageIndex, query.isFetching]);

	const handleTabChange = useCallback((next: EnrollmentListTab) => {
		setTab(next);
		setSearch("");
		setPageIndex(0);
	}, []);

	const handleYearChange = useCallback((year: number) => {
		setFinancialYear(year);
		setTab("all");
		setSearch("");
		setPageIndex(0);
	}, []);

	const handlePageSizeChange = useCallback((size: number) => {
		setPageSize(size);
		setPageIndex(0);
	}, []);

	return {
		financialYear: selectedYear,
		currentFinancialYear,
		/** Only the current year's list can be initiated. */
		isCurrentYear:
			selectedYear !== null && selectedYear === currentFinancialYear,
		tab,
		search,
		pageIndex,
		pageSize,
		pageCount,
		totalCount,
		rows: query.data?.rows ?? [],
		counts: query.data?.counts ?? null,
		yearEnd: query.data?.yearEnd ?? null,
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		isError: query.isError,
		error: query.error,
		refetch: query.refetch,
		setPageIndex,
		handleTabChange,
		handleYearChange,
		handleSearchChange: (value: string) => setSearch(value.slice(0, 100)),
		handlePageSizeChange,
	};
};

/* -------------------------------------------------------------------------- */
/* Upload                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Pick a file -> checked in the browser -> upload. The server saves every
 * valid row and reports the rest; nothing is emailed here.
 */
export const useEnrollmentUpload = (financialYear: number | null) => {
	const { showToast } = useToast();
	const queryClient = useQueryClient();

	const [fileValue, setFileValue] = useState<FileUploadValue | null>(null);
	const file = fileValue?.file ?? null;
	const [parsed, setParsed] = useState<ParsedEnrollmentFile | null>(null);
	const [isParsing, setIsParsing] = useState(false);
	const [result, setResult] = useState<EnrollmentImportResult | null>(null);
	// A newer pick makes an older, slower parse irrelevant.
	const pickRef = useRef(0);

	const mutation = useMutation({
		mutationFn: ({ file: upload, year }: { file: File; year: number }) =>
			medicalEnrollmentApi.importList(upload, year),
		onSuccess: (data) => {
			setResult(data);
			invalidateEnrollments(queryClient);
			showToast({
				type: data.rejected ? "warning" : "success",
				title: "List uploaded",
				description: `${data.created} added, ${data.updated} updated${
					data.rejected ? `, ${data.rejected} rejected` : ""
				}.`,
			});
		},
		onError: (error) =>
			showToast({
				type: "error",
				title: "Upload failed",
				description: getApiErrorMessage(error, "Unable to upload the list."),
			}),
	});

	const handleFileChange = useCallback(
		async (next: FileUploadValue | null) => {
			const pick = ++pickRef.current;
			setFileValue(next);
			setParsed(null);
			setResult(null);
			if (!next?.file) return;
			setIsParsing(true);
			try {
				const checked = await parseEnrollmentFile(next.file);
				if (pick === pickRef.current) setParsed(checked);
			} finally {
				if (pick === pickRef.current) setIsParsing(false);
			}
		},
		[],
	);

	const reset = useCallback(() => {
		pickRef.current += 1;
		setFileValue(null);
		setParsed(null);
		setResult(null);
		setIsParsing(false);
		mutation.reset();
	}, [mutation]);

	const canUpload =
		Boolean(file) &&
		financialYear !== null &&
		!isParsing &&
		!mutation.isPending &&
		Boolean(parsed) &&
		parsed!.fileErrors.length === 0 &&
		parsed!.validCount > 0 &&
		!result;

	const upload = useCallback(async () => {
		if (!file || financialYear === null || !canUpload) return;
		await mutation.mutateAsync({ file, year: financialYear });
	}, [canUpload, file, financialYear, mutation]);

	return {
		fileValue,
		parsed,
		isParsing,
		result,
		isUploading: mutation.isPending,
		canUpload,
		maxRows: MAX_ENROLLMENT_ROWS,
		handleFileChange,
		upload,
		reset,
	};
};

/* -------------------------------------------------------------------------- */
/* Add / edit one retiree                                                      */
/* -------------------------------------------------------------------------- */

export const EMPTY_ENROLLMENT_FORM: EnrollmentFormValues = {
	ticketNumber: "",
	employeeName: "",
	email: "",
	mobile: "",
	grade: "",
	location: "",
	spouseCovered: false,
	spouseName: "",
	premiumAmount: "",
	spousePremiumAmount: "",
};

export const toEnrollmentFormValues = (
	row: EnrollmentRow,
): EnrollmentFormValues => ({
	ticketNumber: row.ticketNumber,
	employeeName: row.employeeName,
	email: row.email ?? "",
	mobile: row.mobile ?? "",
	grade: row.grade ?? "",
	location: row.location ?? "",
	spouseCovered: row.spouseCovered,
	spouseName: row.spouseName ?? "",
	premiumAmount: row.premiumAmount === null ? "" : String(row.premiumAmount),
	spousePremiumAmount:
		row.spousePremiumAmount === null ? "" : String(row.spousePremiumAmount),
});

const NAME = /^[\p{L}][\p{L} .'-]*$/u;
const TICKET = /^[A-Z0-9-]{2,30}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE = /^[6-9]\d{9}$/;
const GRADE = /^[A-Z0-9][A-Z0-9 -]{0,19}$/;

/** Same rules as the upload: ticket, name, grade, email and mobile are mandatory. */
export const validateEnrollmentForm = (
	values: EnrollmentFormValues,
	mode: "create" | "edit",
): EnrollmentFormErrors => {
	const errors: EnrollmentFormErrors = {};
	const ticket = values.ticketNumber.trim().toUpperCase();
	if (!ticket) errors.ticketNumber = "Ticket number is required";
	else if (!TICKET.test(ticket))
		errors.ticketNumber = "Use letters, numbers and hyphens only";

	const name = values.employeeName.trim().replace(/\s+/g, " ");
	if (name.length < 2) errors.employeeName = "Name is required";
	else if (!NAME.test(name))
		errors.employeeName = "Letters, spaces and . ' - only";

	const grade = values.grade.trim();
	if (!grade) errors.grade = "Grade is required";
	else if (!GRADE.test(grade.toUpperCase()))
		errors.grade = "Letters, numbers, spaces and hyphens only";

	const email = values.email.trim();
	if (!email) errors.email = "Email is required";
	else if (!EMAIL.test(email)) errors.email = "Enter a valid email";

	const mobile = values.mobile.replace(/\D/g, "").slice(-10);
	if (!values.mobile.trim()) errors.mobile = "Mobile is required";
	else if (!MOBILE.test(mobile)) errors.mobile = "10-digit mobile starting 6-9";

	const spouse = values.spouseName.trim();
	if (spouse && !NAME.test(spouse))
		errors.spouseName = "Letters, spaces and . ' - only";

	for (const field of ["premiumAmount", "spousePremiumAmount"] as const) {
		const text = values[field].replace(/[₹,\s]/g, "");
		if (text && !(Number.isFinite(Number(text)) && Number(text) >= 0))
			errors[field] = "Enter a number";
	}
	void mode;
	return errors;
};

export const useEnrollmentSave = (options: {
	financialYear: number | null;
	editing: EnrollmentRow | null;
	onSaved: () => void;
}) => {
	const { showToast } = useToast();
	const queryClient = useQueryClient();
	const { financialYear, editing, onSaved } = options;

	const mutation = useMutation({
		mutationFn: (values: EnrollmentFormValues) => {
			if (editing) return medicalEnrollmentApi.update(editing.id, values);
			if (financialYear === null)
				return Promise.reject(new Error("Choose a financial year first."));
			return medicalEnrollmentApi.create(values, financialYear);
		},
		onSuccess: (response) => {
			invalidateEnrollments(queryClient);
			showToast({
				type: "success",
				title: editing ? "Retiree updated" : "Retiree added",
				description: response.warnings?.[0],
			});
			onSaved();
		},
		onError: (error) =>
			showToast({
				type: "error",
				title: "Could not save",
				description: getApiErrorMessage(error, "Unable to save this retiree."),
			}),
	});

	return { save: mutation.mutateAsync, isSaving: mutation.isPending };
};

/* -------------------------------------------------------------------------- */
/* Initiate one                                                                */
/* -------------------------------------------------------------------------- */

type ErrorWithStatus = { response?: { status?: number } };

/**
 * Creates one claim and emails the link. A retiree who already has an open
 * claim gets a 409: the page asks "start another?" and calls again with
 * allowAdditional. The server holds the money of the earlier claim.
 */
export const useEnrollmentContactChange = (onDone: () => void) => {
	const { showToast } = useToast();
	const queryClient = useQueryClient();

	const mutation = useMutation({
		mutationFn: (input: {
			id: string;
			email?: string;
			mobile?: string;
			reason: string;
		}) =>
			medicalEnrollmentApi.changeContact(input.id, {
				email: input.email,
				mobile: input.mobile,
				reason: input.reason,
			}),
		onSuccess: () => {
			invalidateEnrollments(queryClient);
			invalidateMedicalClaims(queryClient);
			showToast({
				type: "success",
				title: "Contact details changed",
				description:
					"The retiree's login and claims were updated. Use Re-send link if a claim is still waiting on them.",
			});
			onDone();
		},
		onError: (error) =>
			showToast({
				type: "error",
				title: "Could not change the details",
				description: getApiErrorMessage(error, "Please try again."),
			}),
	});

	return { change: mutation.mutate, isChanging: mutation.isPending };
};

export const useInitiateEnrollment = () => {
	const { showToast } = useToast();
	const queryClient = useQueryClient();
	const [needsConfirm, setNeedsConfirm] = useState<EnrollmentRow | null>(null);

	const mutation = useMutation({
		mutationFn: ({
			row,
			allowAdditional,
		}: {
			row: EnrollmentRow;
			allowAdditional: boolean;
		}) => medicalEnrollmentApi.initiateOne(row.id, { allowAdditional }),
		onSuccess: (response, { row }) => {
			setNeedsConfirm(null);
			invalidateEnrollments(queryClient);
			invalidateMedicalClaims(queryClient);
			showToast({
				type: "success",
				title: "Claim initiated",
				description:
					response.message ?? `A claim link was sent to ${row.employeeName}.`,
			});
		},
		onError: (error, { row, allowAdditional }) => {
			if (
				!allowAdditional &&
				(error as ErrorWithStatus).response?.status === 409
			) {
				setNeedsConfirm(row);
				return;
			}
			showToast({
				type: "error",
				title: "Could not initiate",
				description: getApiErrorMessage(error, "Unable to initiate this claim."),
			});
		},
	});

	const initiate = useCallback(
		(row: EnrollmentRow, allowAdditional = false) =>
			mutation.mutate({ row, allowAdditional }),
		[mutation],
	);

	return {
		initiate,
		isInitiating: mutation.isPending,
		initiatingId: mutation.isPending ? mutation.variables?.row.id : undefined,
		/** The retiree who already has an open claim, awaiting a yes/no. */
		needsConfirm,
		dismissConfirm: () => setNeedsConfirm(null),
		confirmAdditional: () => {
			if (needsConfirm) mutation.mutate({ row: needsConfirm, allowAdditional: true });
		},
	};
};

/* -------------------------------------------------------------------------- */
/* Initiate all                                                                */
/* -------------------------------------------------------------------------- */

const isFinished = (progress: InitiateAllProgress | null) =>
	progress?.status === "completed" || progress?.status === "failed";

export const useInitiateAll = (financialYear: number | null, enabled: boolean) => {
	const { showToast } = useToast();
	const queryClient = useQueryClient();
	const [jobId, setJobId] = useState<string | null>(null);
	const [progress, setProgress] = useState<InitiateAllProgress | null>(null);

	const previewQuery = useQuery({
		queryKey: enrollmentKeys.preview(financialYear ?? 0),
		queryFn: () => medicalEnrollmentApi.previewInitiateAll(financialYear!),
		enabled: enabled && financialYear !== null,
		staleTime: 5_000,
		refetchOnWindowFocus: false,
	});

	const startMutation = useMutation({
		mutationFn: () => medicalEnrollmentApi.startInitiateAll(financialYear!),
		onSuccess: (data) => {
			setProgress({
				status: "waiting",
				totalRows: data.ready,
				processedRows: 0,
				failedRows: 0,
				errors: [],
			});
			setJobId(data.jobId);
		},
		onError: (error) =>
			showToast({
				type: "error",
				title: "Could not start",
				description: getApiErrorMessage(error, "Unable to start the batch."),
			}),
	});

	// Poll until the background job finishes.
	useEffect(() => {
		if (!jobId) return;
		let cancelled = false;
		let timer: ReturnType<typeof setTimeout> | undefined;

		const tick = async () => {
			try {
				const next = await medicalEnrollmentApi.getInitiateAllStatus(jobId);
				if (cancelled) return;
				setProgress(next);
				if (next.status === "completed" || next.status === "failed") {
					invalidateEnrollments(queryClient);
					invalidateMedicalClaims(queryClient);
					return;
				}
			} catch (error) {
				if (cancelled) return;
				// A blip should not end the polling; a 404 means the job is gone.
				if ((error as ErrorWithStatus).response?.status === 404) {
					setProgress((current) =>
						current
							? { ...current, status: "failed", failedReason: "Job not found" }
							: current,
					);
					return;
				}
			}
			timer = setTimeout(() => void tick(), POLL_INTERVAL_MS);
		};

		void tick();
		return () => {
			cancelled = true;
			if (timer) clearTimeout(timer);
		};
	}, [jobId, queryClient]);

	const reset = useCallback(() => {
		setJobId(null);
		setProgress(null);
		startMutation.reset();
		void previewQuery.refetch();
	}, [previewQuery, startMutation]);

	return {
		preview: previewQuery.data ?? null,
		isPreviewLoading: previewQuery.isLoading,
		previewError: previewQuery.isError
			? getApiErrorMessage(previewQuery.error, "Unable to load the counts.")
			: null,
		start: () => startMutation.mutate(),
		isStarting: startMutation.isPending,
		progress,
		isRunning: Boolean(jobId) && !isFinished(progress),
		isFinished: isFinished(progress),
		reset,
	};
};

export type { EnrollmentRow };
