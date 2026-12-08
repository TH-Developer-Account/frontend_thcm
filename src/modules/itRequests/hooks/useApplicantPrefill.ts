// Applicant block behaviour shared by the IT request forms:
// - prefill with the signed-in user (and restore it when "On behalf" is unticked)
// - "On behalf" employee lookup against the user master (GET /users?search=)
// - department from the app's master data (divisions, the same list the user
//   profile screen uses). The form holds the master id; prefilled users are
//   matched by id, code or name, like useUserInfo does.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";

import type { AuthUser } from "../../../common/common.types";
import { useAuth } from "../../../context/Auth/AuthContext";
import { useMasterData } from "../../../hooks/useMasterData";
import { userApi } from "../../admin/users/users.api";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import type { MasterOption } from "../../admin/Masters/masterData.types";
import { emptyApplicant } from "../utils/applicant.schema";

/** Match a stored department (id, code or name) to a divisions master id. */
const toDepartmentId = (
	options: MasterOption[] | undefined,
	stored: string | null | undefined,
): string => {
	const wanted = (stored ?? "").trim().toLowerCase();
	if (!wanted) return "";
	return (
		(options ?? []).find(
			(option) =>
				option.value.toLowerCase() === wanted ||
				option.code?.toLowerCase() === wanted ||
				option.label.trim().toLowerCase() === wanted,
		)?.value ?? ""
	);
};

export type EmployeeLookupState =
	| { status: "idle" | "loading"; message?: undefined }
	| { status: "found" | "error"; message: string };

type ApplicantFields = Omit<
	typeof emptyApplicant,
	"onBehalf" | "lookupEmployeeId" | "employeeType"
>;

// /users/me does not return employeeCode or location yet, so those stay
// blank for self-requests until the backend adds them.
const fromAuthUser = (
	user: AuthUser | null,
	divisions: MasterOption[] | undefined,
): ApplicantFields => ({
	...emptyApplicant,
	applicantFirstName: user?.first_name ?? "",
	applicantLastName: user?.last_name ?? "",
	applicantDesignation: user?.designation ?? "",
	applicantDepartment: toDepartmentId(divisions, user?.department),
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

	const divisions = masters?.divisions;

	// Fill in the signed-in user once the master data is in, without
	// overwriting an on-behalf entry.
	useEffect(() => {
		if (!user || departmentsLoading || prefilledFor.current === user.id) return;
		prefilledFor.current = user.id;
		if (!form.getValues("onBehalf")) applyApplicant(fromAuthUser(user, divisions));
	}, [user, divisions, departmentsLoading, form, applyApplicant]);

	const departmentOptions = useMemo(
		() =>
			(divisions ?? []).map((option) => ({
				label: option.label,
				value: option.value,
			})),
		[divisions],
	);

	/** Name of the selected department, for the request payload. */
	const departmentName = useCallback(
		(departmentId: string) =>
			divisions?.find((option) => option.value === departmentId)?.label ?? "",
		[divisions],
	);

	const onToggleOnBehalf = useCallback(
		(checked: boolean) => {
			setLookup({ status: "idle" });
			form.setValue("lookupEmployeeId", "");
			form.setValue("employeeType", "EMPLOYEE");
			applyApplicant(
				checked ? { ...emptyApplicant } : fromAuthUser(user, divisions),
			);
		},
		[form, user, divisions, applyApplicant],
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
				applicantDepartment: toDepartmentId(divisions, match.department),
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
	}, [form, divisions, applyApplicant]);

	return {
		departmentName,
		departmentOptions,
		departmentsLoading,
		lookup,
		onLookup,
		onToggleOnBehalf,
	};
};
