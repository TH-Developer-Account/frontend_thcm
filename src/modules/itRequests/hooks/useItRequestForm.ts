// Shared by every IT request form: react-hook-form + zod, applicant prefill,
// and submit to POST /access-request. Each form only supplies its schema,
// default values and payload mapper.
import { useMutation } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import {
	useForm,
	type DefaultValues,
	type FieldValues,
	type Resolver,
	type UseFormReturn,
} from "react-hook-form";
import { useNavigate } from "react-router-dom";
import type { ZodType } from "zod";

import { useToast } from "../../../context/Auth/AuthContext";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import { itRequestApi } from "../api/itRequest.api";
import { IT_REQUEST_BASE_PATH } from "../utils/itRequest.constants";
import type { AccessRequestPayload } from "../utils/itRequest.payload";
import { useApplicantPrefill } from "./useApplicantPrefill";

type UseItRequestFormOptions<TValues extends FieldValues> = {
	schema: ZodType<TValues>;
	defaultValues: TValues;
	/** Maps form values (plus the department's name) to the request body. */
	toPayload: (values: TValues, departmentName: string) => AccessRequestPayload;
	/** Toast title on success, e.g. "IMAC request submitted". */
	successTitle: string;
};

export const useItRequestForm = <TValues extends FieldValues>({
	schema,
	defaultValues,
	toPayload,
	successTitle,
}: UseItRequestFormOptions<TValues>): ItRequestFormController<TValues> => {
	const navigate = useNavigate();
	const { showToast } = useToast();

	const form = useForm<TValues>({
		resolver: zodResolver(schema) as unknown as Resolver<TValues>,
		defaultValues: defaultValues as DefaultValues<TValues>,
		mode: "onSubmit",
		reValidateMode: "onChange",
	});

	const applicant = useApplicantPrefill(form);

	const createMutation = useMutation({
		mutationFn: itRequestApi.create,
		onSuccess: (created) => {
			showToast({
				type: "success",
				title: successTitle,
				description: created?.referenceNumber
					? `Reference ${created.referenceNumber}. You can track it under My requests.`
					: "You can track it under My requests.",
			});
			navigate(IT_REQUEST_BASE_PATH);
		},
		onError: (error) =>
			showToast({
				type: "error",
				title: "Request not submitted",
				description: getApiErrorMessage(
					error,
					"Something went wrong. Please try again.",
				),
			}),
	});

	const submit = form.handleSubmit((values) =>
		createMutation.mutate(
			toPayload(
				values,
				applicant.departmentName(String(values.applicantDepartment ?? "")),
			),
		),
	);

	const cancel = () => navigate(IT_REQUEST_BASE_PATH);

	return {
		form,
		applicant,
		submit,
		cancel,
		isSubmitting: createMutation.isPending,
	};
};

export type ItRequestFormController<TValues extends FieldValues> = {
	form: UseFormReturn<TValues>;
	applicant: ReturnType<typeof useApplicantPrefill>;
	submit: () => Promise<void>;
	cancel: () => void;
	isSubmitting: boolean;
};
