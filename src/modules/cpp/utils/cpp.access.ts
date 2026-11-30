// utils/cpp.access.ts — the one list of CPP permissions, used by the routes,
// the sidebar and the listing page.
import type { PermissionAction } from "../../../context/Auth/AuthContext";

type CppAccess = { app: string; module: string; action: PermissionAction };

export const CPP_ACCESS = {
	viewRequests: { app: "CPP", module: "CPP_REQUEST", action: "read" },
	editRequests: { app: "CPP", module: "CPP_REQUEST", action: "write" },
	/** Also what makes someone a CPP admin (sees all submitted requests). */
	admin: { app: "CPP", module: "CPP_APPROVAL_MATRIX", action: "write" },
} as const satisfies Record<string, CppAccess>;

export type CppAccessKey = keyof typeof CPP_ACCESS;
