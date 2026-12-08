// Applicant block behaviour shared by the IT request forms:
// - prefill with the signed-in user (and restore it when "On behalf" is unticked)
// - "On behalf" employee lookup against the user master (GET /users?search=)
// - department options from the master data feed (divisions)
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";

import type { AuthUser } from "../../../common/common.types";
import { useAuth } from "../../../context/Auth/AuthContext";
import { useMasterData } from "../../../hooks/useMasterData";
import { userApi } from "../../admin/users/users.api";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import { emptyApplicant } from "../utils/applicant.schema";

export type EmployeeLookupState =
	| { status: "idle" | "loading"; message?: undefined }
	| { status: "found" | "error"; message: string };

type ApplicantFields = Omit<
	typeof emptyApplicant,
	"onBehalf" | "lookupEmployeeId" | "employeeType"
>;

// /users/me does not return employeeCode or location yet, so those stay
// blank for self-requests until the backend adds them.
const fromAuthUser = (user: AuthUser | null): ApplicantFields => ({
	...emptyApplicant,
	applicantFirstName: user?.first_name ?? "",
	applicantLastName: user?.last_name ?? "",
	applicantDesignation: user?.designation ?? "",
	applicantDepartment: user?.department ?? "",
	applicantLocation: user?.branch ?? "",
	applicantMobileNumber: (user?.phone_number ?? "").replace(/\D/g, "").slice(-10),
	applicantEmail: user?.email ?? "",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const useApplicantPrefill = (form: UseFormReturn<any>) => {
	const { user } = useAuth();
	const { data: masters, isLoading: departmentsLoading } = useMasterData();
	const [lookup, setLookup] = useState<EmployeeLookupState>({
		status: "idle",
	});
	const prefilledFor = useRef<string | null>(null);

	// Only the applicant* fields: never touch onBehalf, the lookup box or
	// the applicant type from here.
	const applyApplicant = useCallback(
		(values: ApplicantFields) => {
			for (const [key, value] of Object.entries(values)) {
				if (!key.startsWith("applicant")) continue;
				form.setValue(key, value, { shouldDirty: true });
			}
			if (form.formState.submitCount > 0) void form.trigger();
		},
		[form],
	);

	// Fill in the signed-in user once, without overwriting an on-behalf entry.
	useEffect(() => {
		if (!user || prefilledFor.current === user.id) return;
		prefilledFor.current = user.id;
		if (!form.getValues("onBehalf")) applyApplicant(fromAuthUser(user));
	}, [user, form, applyApplicant]);

	const departmentOptions = useMemo(() => {
		const options = (masters?.divisions ?? []).map((option) => ({
			label: option.label,
			value: option.label,
		}));
		const own = user?.department;
		if (own && !options.some((option) => option.value === own)) {
			options.unshift({ label: own, value: own });
		}
		return options;
	}, [masters, user]);

	const onToggleOnBehalf = useCallback(
		(checked: boolean) => {
			setLookup({ status: "idle" });
			form.setValue("lookupEmployeeId", "");
			form.setValue("employeeType", "EMPLOYEE");
			applyApplicant(checked ? { ...emptyApplicant } : fromAuthUser(user));
		},
		[form, user, applyApplicant],
	);

	const onLookup = useCallback(async () => {
		const employeeId = String(form.getValues("lookupEmployeeId") ?? "").trim();
		if (!employeeId) {
			setLookup({ status: "error", message: "Enter an employee ID to search" });
			return;
		}

		setLookup({ status: "loading" });
		try {
			const matches = await userApi.getUsers({ search: employeeId });
			const match = matches.find(
				(candidate) =>
					candidate.employeeCode.toLowerCase() === employeeId.toLowerCase(),
			);
			if (!match) {
				setLookup({
					status: "error",
					message: `No active employee found with ID ${employeeId}. Fill in the details below by hand.`,
				});
				return;
			}

			form.setValue("employeeType", "EMPLOYEE");
			applyApplicant({
				...emptyApplicant,
				applicantFirstName: match.firstName,
				applicantLastName: match.lastName,
				applicantDesignation: match.designation ?? "",
				applicantEmployeeId: match.employeeCode,
				applicantLocation: match.location || match.branch || "",
				applicantDepartment: match.department ?? "",
				applicantMobileNumber: match.phoneNumber
					.replace(/\D/g, "")
					.slice(-10),
				applicantEmail: match.email,
			});
			setLookup({
				status: "found",
				message: `${match.firstName} ${match.lastName}`.trim(),
			});
		} catch (error) {
			setLookup({
				status: "error",
				message: getApiErrorMessage(
					error,
					"Employee search failed. Please try again.",
				),
			});
		}
	}, [form, applyApplicant]);

	return {
		departmentOptions,
		departmentsLoading,
		lookup,
		onLookup,
		onToggleOnBehalf,
	};
};
