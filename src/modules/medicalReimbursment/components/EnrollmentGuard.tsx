// Route access for the retiree pages. Without read access to the retiree
// list module the user is sent to "Forbidden". The API enforces the same rule
// (mediclaim.routes.ts), so this only keeps the page from opening.
import type { ReactElement } from "react";
import { Navigate } from "react-router-dom";

import { useAuth } from "../../../context/Auth/useAuth";
import { MEDICAL_ENROLLMENT_ACCESS } from "../utils/medical-claim.sidebar";

type Props = {
	children: ReactElement;
};

export default function EnrollmentGuard({ children }: Props) {
	const { isLoading, can } = useAuth();
	const { action, app, module } = MEDICAL_ENROLLMENT_ACCESS;

	// Still resolving who the user is: don't redirect yet.
	if (isLoading) return null;

	return can(action, app, module) ? (
		children
	) : (
		<Navigate to="/forbidden" replace />
	);
}
