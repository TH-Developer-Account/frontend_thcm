import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../../../context/Auth/useAuth";
import { dealerAuditApi } from "../api/dealer-audit.api";
import { resolveDealerAuditRole } from "../utils/dealer-audit.access.ts";
import { dealerAuditKeys } from "../utils/dealer-audit.queries.ts";
import {
	getDealerAuditPermissions,
	resolveAuditPermissions,
	type DealerAuditPermissions,
} from "../utils/dealer-audit.permissions.ts";
import type {
	DealerAudit,
	DealerAuditListItem,
	DealerAuditRole,
} from "../types/dealer-audit.types.ts";

// Must match the app/module keys the backend's authorize() checks.
const APP_KEY = "DEALER_AUDIT";
const MODULE_ADMIN = "DEALER_AUDIT_ADMIN";
const MODULE_REVIEW = "DEALER_AUDIT_REVIEW";
const MODULE_DEALER = "DEALER_AUDIT_DEALER";

/** How long a missing role is treated as "still loading" after sign-in. */
const GRANTS_GRACE_MS = 8000;

export interface DealerAuditSession {
	role: DealerAuditRole | undefined;
	/** true while the session is still being restored — do not deny yet. */
	isLoading: boolean;
	userId: string | null;
	/**
	 * TODO(dealer-id): the User object carries no dealer id yet. Until the
	 * backend adds one, dealer scoping is enforced by the API alone.
	 */
	dealerId: string | null;
	/** Role-level permissions (not yet narrowed by a specific audit). */
	permissions: DealerAuditPermissions;
}

/**
 * Bridges the app's {app, module, action} permissions onto Dealer Audit's
 * role model. See resolveDealerAuditRole for the mapping rules.
 */
export function useDealerAuditSession(): DealerAuditSession {
	const {
		user,
		isLoading,
		can,
		canManageApp,
		permissions: grants,
		administeredApps,
		isSuperAdmin,
	} = useAuth();

	const userRole = user?.userType === "DEALER" ? "DEALER" : user?.role;
	const designation = user?.designation;
	const userId = user?.id ?? null;

	// Approvals are for people on an approval chain, so the server says who.
	// Dealers never are, so they skip the call.
	const isDealerUser = userRole === "DEALER";
	const approverQuery = useQuery({
		queryKey: dealerAuditKeys.myAccess(),
		queryFn: ({ signal }) => dealerAuditApi.getMyAccess(signal),
		enabled: Boolean(user) && !isDealerUser,
		staleTime: 5 * 60_000,
	});
	const isApprover = approverQuery.data?.isApprover === true;
	const approverLoading = Boolean(user) && !isDealerUser && approverQuery.isLoading;

	const role = useMemo(
		() =>
			resolveDealerAuditRole({
				userRole,
				designation,
				isAppAdmin: canManageApp(APP_KEY),
				canAdminWrite: can("write", APP_KEY, MODULE_ADMIN),
				canAdminRead: can("read", APP_KEY, MODULE_ADMIN),
				canReviewWrite: can("write", APP_KEY, MODULE_REVIEW),
				canDealerRead: can("read", APP_KEY, MODULE_DEALER),
				isApprover,
			}),
		[userRole, designation, can, canManageApp, isApprover],
	);

	// Approvals screen: approvers only, whatever else their role allows.
	const permissions = useMemo(
		() => ({
			...getDealerAuditPermissions(role),
			canViewApprovals: isApprover,
		}),
		[role, isApprover],
	);

	// Right after login the user is known before their grants arrive, so the
	// role is briefly undefined. While the user has no grants at all, keep
	// waiting (up to a limit) instead of showing "access restricted"; once
	// grants exist and still give no role, the user really has no access.
	const grantsPending =
		!isSuperAdmin && grants.length === 0 && administeredApps.length === 0;
	const [hasWaited, setHasWaited] = useState(false);
	useEffect(() => {
		if (role || !grantsPending) {
			setHasWaited(false);
			return;
		}
		const timer = window.setTimeout(() => setHasWaited(true), GRANTS_GRACE_MS);
		return () => window.clearTimeout(timer);
	}, [role, grantsPending]);

	return {
		role,
		isLoading:
			isLoading ||
			!user ||
			approverLoading ||
			(!role && grantsPending && !hasWaited),
		userId,
		dealerId: null,
		permissions,
	};
}

/** Role-level permissions — keeps the signature existing pages rely on. */
export function useDealerAuditAccess(): DealerAuditPermissions {
	return useDealerAuditSession().permissions;
}

/** Permissions narrowed by scope and the audit's current workflow status. */
export function useAuditPermissions(
	audit:
		| (Pick<
				DealerAuditListItem,
				"status" | "dealerId" | "assignedReviewer" | "openClarificationCount"
		  > &
				Partial<Pick<DealerAudit, "reviewSubmitted" | "viewerCanApprove">>)
		| undefined,
): DealerAuditPermissions {
	const { role, userId, dealerId } = useDealerAuditSession();

	const status = audit?.status;
	const auditDealerId = audit?.dealerId;
	const assignedReviewerId = audit?.assignedReviewer?.id ?? null;
	const openClarificationCount = audit?.openClarificationCount ?? 0;
	const reviewSubmitted = audit?.reviewSubmitted ?? false;
	const viewerCanApprove = audit?.viewerCanApprove ?? false;

	return useMemo(
		() =>
			resolveAuditPermissions(
				role,
				{ userId, dealerId },
				status && auditDealerId
					? {
							status,
							dealerId: auditDealerId,
							assignedReviewerId,
							openClarificationCount,
							reviewSubmitted,
							viewerCanApprove,
						}
					: undefined,
			),
		[
			role,
			userId,
			dealerId,
			status,
			auditDealerId,
			assignedReviewerId,
			openClarificationCount,
			reviewSubmitted,
			viewerCanApprove,
		],
	);
}
