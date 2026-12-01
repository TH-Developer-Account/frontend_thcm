// components/CppGuard.tsx — route access for CPP pages. Signed-in check comes
// from ProtectedRoute; without the module permission the user gets "Access denied".
// The API enforces the same rules (cpp.routes.ts).
import type { ReactElement } from "react";
import { Navigate } from "react-router-dom";

import { useAuth } from "../../../context/Auth/useAuth";
import ProtectedRoute from "../../../routes/ProtectedRoute";
import { CPP_ACCESS, type CppAccessKey } from "../utils/cpp.access";

type CppGuardProps = {
	access: CppAccessKey;
	children: ReactElement;
};

const CppPermissionCheck = ({ access, children }: CppGuardProps) => {
	const { can } = useAuth();
	const { app, module, action } = CPP_ACCESS[access];
	return can(action, app, module) ? (
		children
	) : (
		<Navigate to="/forbidden" replace />
	);
};

export default function CppGuard(props: CppGuardProps) {
	return (
		<ProtectedRoute>
			<CppPermissionCheck {...props} />
		</ProtectedRoute>
	);
}
