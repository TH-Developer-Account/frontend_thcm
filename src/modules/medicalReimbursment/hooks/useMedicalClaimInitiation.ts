import * as React from "react";
import { useMemo } from "react";
import { useForm, type SubmitErrorHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useParams } from "react-router-dom";

import { useToast } from "../../../context/Auth/AuthContext";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import {
	DEFAULT_COUNTRY_CODE,
	joinMobile,
	splitMobile,
} from "../../../utils/phone";
import {
	useInitiateMedicalClaimMutation,
	useMedicalClaimDetailQuery,
	useResendMedicalClaimLinkMutation,
} from "./useMedicalClaimMutations";
import type {
	MedicalClaimInitiationPayload,
	MedicalClaimInitiationValues,
} from "../types/medicalClaimInitiation.types";
import type { MedicalClaimDetail } from "../types/medicalClaimListing.types";
import {
	medicalClaimInitiationFormSchema,
	toNationalMobile,
	type MedicalClaimInitiationFormValues,
} from "../utils/reimbursementClaim.schemas";

const EMPTY_VALUES: MedicalClaimInitiationValues = {
	employeeName: "",
	email: "",
	mobile: "",
	status: undefined,
	referenceNumber: "",
	ticketNumber: "",
};

type UseMedicalClaimInitiationArgs = {
	claimId?: string;
	initialValues?: Partial<MedicalClaimInitiationValues>;
	shouldFetchDetails?: boolean;
	onSubmitSuccess?: () => void | Promise<void>;
};

const mapDetailToForm = (
	response:
		| Partial<MedicalClaimInitiationValues>
		| MedicalClaimDetail
		| null
		| undefined,
): MedicalClaimInitiationValues => ({
	employeeName: response?.employeeName ?? "",
	email: response?.email ?? "",
	mobile: response?.mobile ?? "",
	ticketNumber: response?.ticketNumber ?? "",
	status: response?.status ?? undefined,
	referenceNumber: response?.referenceNumber ?? "",
});

/**
 * Stored claim (mobile = "9845012345" or a legacy "+919845012345") -> form
 * values (countryCode = "+91", mobile = "9845012345"). Every path that fills
 * the form (defaults, detail load, reset) goes through this one function.
 */
const toFormValues = (
	source: MedicalClaimInitiationValues,
): MedicalClaimInitiationFormValues => {
	const { countryCode, mobile } = splitMobile(source.mobile ?? "");

	return {
		employeeName: source.employeeName ?? "",
		ticketNumber: source.ticketNumber ?? "",
		email: source.email ?? "",
		countryCode,
		mobile,
		status: source.status,
		referenceNumber: source.referenceNumber,
	};
};

/** Single-claim initiation (create) and the initiation detail view (resend). */
export const useMedicalClaimInitiation = ({
	claimId,
	initialValues,
	shouldFetchDetails = false,
	onSubmitSuccess,
}: UseMedicalClaimInitiationArgs = {}) => {
	const navigate = useNavigate();
	const { showToast } = useToast();
	const params = useParams<{
		id?: string;
		claimId?: string;
		initiationId?: string;
	}>();
	const resolvedClaimId =
		claimId ?? params.initiationId ?? params.claimId ?? params.id ?? "";
	const initialResolvedValues = useMemo(
		() => ({ ...EMPTY_VALUES, ...initialValues }),
		[initialValues],
	);

	const {
		register,
		handleSubmit,
		reset,
		control,
		formState: { errors, isDirty, isSubmitting: isFormSubmitting },
	} = useForm<MedicalClaimInitiationFormValues>({
		resolver: zodResolver(medicalClaimInitiationFormSchema),
		// Validate on every keystroke so errors appear as the user types.
		mode: "onChange",
		reValidateMode: "onChange",
		defaultValues: toFormValues(initialResolvedValues),
	});

	const detailQuery = useMedicalClaimDetailQuery(
		resolvedClaimId,
		shouldFetchDetails,
	);
	const initiateMutation = useInitiateMedicalClaimMutation();
	const resendLinkMutation = useResendMedicalClaimLinkMutation();

	React.useEffect(() => {
		if (!shouldFetchDetails || !detailQuery.data) return;
		reset(toFormValues(mapDetailToForm(detailQuery.data)));
	}, [detailQuery.data, shouldFetchDetails, reset]);

	React.useEffect(() => {
		if (shouldFetchDetails) return;
		reset(toFormValues(initialResolvedValues));
	}, [initialResolvedValues, shouldFetchDetails, reset]);

	const isSubmitting = isFormSubmitting || initiateMutation.isPending;

	const handleReset = () => {
		reset();
	};

	/** Called by handleSubmit when validation fails: keep the old summary toast. */
	const onInvalid: SubmitErrorHandler<MedicalClaimInitiationFormValues> = (
		fieldErrors,
	) => {
		const firstMessage = Object.values(fieldErrors)
			.map((error) => (error as { message?: string } | undefined)?.message)
			.find(Boolean);
		showToast({
			type: "error",
			title: "Please fix the highlighted fields",
			description: firstMessage ?? "Please check the details and try again.",
		});
	};

	const onValid = async (formValues: MedicalClaimInitiationFormValues) => {
		if (initiateMutation.isPending) return;

		// The split fields are recombined here so the API payload shape is
		// unchanged: `mobile` is still a single string.
		const nationalMobile = toNationalMobile(
			formValues.countryCode,
			formValues.mobile,
		);
		const payload: MedicalClaimInitiationPayload = {
			employeeName: formValues.employeeName,
			ticketNumber: formValues.ticketNumber,
			email: formValues.email,
			// India: the 10-digit national number — the same form the guest
			// login, the public claim form and the bulk import use, so the guest
			// identity (keyed by mobile) always matches. Other countries keep
			// the full "+<country code><national number>".
			mobile:
				formValues.countryCode === DEFAULT_COUNTRY_CODE
					? nationalMobile
					: joinMobile(formValues.countryCode, nationalMobile),
		};

		try {
			const response = await initiateMutation.mutateAsync(payload);
			await onSubmitSuccess?.();
			const mailFailed = response?.mailSent === false;
			showToast({
				type: mailFailed ? "error" : "success",
				title: mailFailed
					? "Claim initiated — email not sent"
					: "Submitted successfully",
				description:
					response?.message ??
					"The medical claim was initiated and the access link was sent successfully.",
			});
			reset(toFormValues(EMPTY_VALUES));
			navigate("/medi-claim/listing?tab=initiation");
		} catch (error) {
			// The current backend saves the claim BEFORE emailing the link, so
			// a server error (e.g. mail failure) can still have created it.
			// Refresh the list and warn, so nobody retries into a duplicate.
			const status = (error as { response?: { status?: number } })?.response
				?.status;
			const mayExist = !status || status >= 500;
			showToast({
				type: "error",
				title: "Medical claim initiation failed",
				description: mayExist
					? `${getApiErrorMessage(error, "Something went wrong.")} The claim may still have been created — check the Initiation tab (you can resend the link from there) before trying again.`
					: getApiErrorMessage(error, "Please try again."),
			});
		}
	};

	const handleResendLink = async () => {
		if (!resolvedClaimId || resendLinkMutation.isPending) return;
		try {
			const response = await resendLinkMutation.mutateAsync(resolvedClaimId);
			showToast({
				type: "success",
				title: "Link sent",
				description:
					response?.message ??
					"The medical claim access link was re-sent successfully.",
			});
		} catch (error) {
			showToast({
				type: "error",
				title: "Unable to re-send link",
				description: getApiErrorMessage(error, "Please try again."),
			});
		}
	};

	return {
		register,
		control,
		errors,
		isDirty,
		isSubmitting,
		isResendingLink: resendLinkMutation.isPending,
		isDetailLoading: detailQuery.isLoading,
		handleReset,
		// Exposed raw (not pre-applied): the form calls
		// `handleSubmit(onValid, onInvalid)` inline in its event handlers.
		handleSubmit,
		onValid,
		onInvalid,
		handleResendLink,
	};
};
