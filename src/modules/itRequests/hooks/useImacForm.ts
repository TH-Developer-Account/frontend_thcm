// Asset IMAC form: values, validation, applicant prefill and submit.
// Submit validates everything (the error summary lists and focuses problems),
// then POST /access-request with category "IMAC".
import { useMutation } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";

import { useToast } from "../../../context/Auth/AuthContext";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import { itRequestApi } from "../api/itRequest.api";
import {
	imacDefaultValues,
	imacSchema,
	type ImacFormValues,
} from "../utils/imac.schema";
import { IT_REQUEST_BASE_PATH } from "../utils/itRequest.constants";
import { imacToPayload } from "../utils/itRequest.payload";
import { useApplicantPrefill } from "./useApplicantPrefill";

export const useImacForm = () => {
	const navigate = useNavigate();
	const { showToast } = useToast();

	const form = useForm<ImacFormValues>({
		resolver: zodResolver(imacSchema),
		defaultValues: imacDefaultValues,
		mode: "onSubmit",
		reValidateMode: "onChange",
	});

	const applicant = useApplicantPrefill(form);

	const createMutation = useMutation({
		mutationFn: itRequestApi.create,
		onSuccess: (created) => {
			showToast({
				type: "success",
				title: "IMAC request submitted",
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
		createMutation.mutate(imacToPayload(values)),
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
