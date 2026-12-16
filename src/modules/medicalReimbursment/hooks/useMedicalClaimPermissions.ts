import { useMemo } from "react";

import type {
	ReimbursementClaimActor,
	ReimbursementClaimFormMode,
} from "../types/reimbursementClaim.types";
import {
	GUEST_EDITABLE_STATUSES,
	IN_REVIEW_STATUSES,
	PUBLIC_EDITABLE_STATUSES,
	normalizeStatus,
} from "../utils/medicalClaimStatus.constants";
import { MEDICLAIM_BACKEND } from "../utils/mediclaimBackend.config";

/*
 * ----------------------------------------------------------------------------
 * Medical claim permissions — single source of truth for "who can do what".
 * ----------------------------------------------------------------------------
 *
 * Three ways into a claim:
 *   - "public"   → retired employee via the token link (/medi-claim/public/:token)
 *   - "guest"    → retired employee logged into the guest portal
 *   - "internal" → THCM user (initiator / workflow approver)
 *
 * "public" and "guest" are both the claimant. A claimant can NEVER review
 * line items (approved amount / approve / remarks), whatever the workflow
 * data says. The backend enforces every one of these rules again.
 */

export type MedicalClaimAccessContext = "public" | "guest" | "internal";

/** The subset of getWorkflowApproverData()'s result this hook needs. */
export type MedicalClaimWorkflowAccess = {
	isCurrentStageApprover?: boolean;
	isExternalApprover?: boolean;
	wasExternalApprover?: boolean;
	canActNow?: boolean;
};

export type ResolveMedicalClaimPermissionsArgs = {
	context: MedicalClaimAccessContext;
	/** Claim status from the API (case-insensitive). */
	status?: string | null;
	/** Internal only — workflow approver data for the logged-in user. */
	workflow?: MedicalClaimWorkflowAccess | null;
	/** Internal only — true when the logged-in user initiated the claim. */
	isInitiator?: boolean;
	/** Guest only — true when the guest is starting a brand-new claim. */
	isCreate?: boolean;
	/** Internal only — the user administers the Medical Claim app. */
	isAdmin?: boolean;
	/** Internal only — the user is on the medical escalation team. */
	isEscalation?: boolean;
};

export type MedicalClaimPermissions = {
	context: MedicalClaimAccessContext;
	normalizedStatus: string;

	// Who is looking
	isClaimant: boolean;
	isInternalUser: boolean;
	isInitiator: boolean;
	isCurrentApprover: boolean;
	isExternalApprover: boolean;
	actorRole: ReimbursementClaimActor;

	// Claim form (header + bill rows)
	mode: ReimbursementClaimFormMode;
	canEditClaim: boolean;
	canSaveDraft: boolean;
	canSubmit: boolean;

	// Line-item review (Approved Amount / Approved / Remarks columns)
	canReviewLineItems: boolean;
	/** Hide the review columns entirely (claimant filling a fresh claim). */
	hideReviewColumns: boolean;

	// Workflow
	canApprove: boolean;
	canClarify: boolean;
	canComment: boolean;
	canViewWorkflow: boolean;
	canViewAudit: boolean;

	// Claim-level actions
	canExport: boolean;
	canDownloadPdf: boolean;
	canResendLink: boolean;
	canClose: boolean;
	/** Administrators: remind whoever the claim is waiting on (expedite). */
	canRemind: boolean;
};

/** Pure resolver — unit-testable without React. */
export function resolveMedicalClaimPermissions({
	context,
	status,
	workflow,
	isInitiator = false,
	isCreate = false,
	isAdmin = false,
	isEscalation = false,
}: ResolveMedicalClaimPermissionsArgs): MedicalClaimPermissions {
	const normalizedStatus = normalizeStatus(status);

	const isClaimant = context !== "internal";
	const isInternalUser = !isClaimant;
	const isInternalInitiator = isInternalUser && isInitiator;

	const isExternalApprover =
		isInternalUser &&
		Boolean(workflow?.isExternalApprover || workflow?.wasExternalApprover);
	const isCurrentApprover =
		isInternalUser && Boolean(workflow?.isCurrentStageApprover);

	// Approving only makes sense while the claim is in the workflow. An
	// unknown status (field missing) defers to the workflow data.
	// With the Approver (IN_PROGRESS) or with TCS (RECOMMENDED_FOR_PAYMENT).
	const isInWorkflow =
		!normalizedStatus || IN_REVIEW_STATUSES.has(normalizedStatus);
	const canActNow =
		isCurrentApprover && Boolean(workflow?.canActNow) && isInWorkflow;

	let canEditClaim = false;
	if (context === "public") {
		// Unknown status is treated as editable — the backend still rejects a used token.
		canEditClaim =
			!normalizedStatus || PUBLIC_EDITABLE_STATUSES.has(normalizedStatus);
	} else if (context === "guest") {
		canEditClaim = isCreate || GUEST_EDITABLE_STATUSES.has(normalizedStatus);
	}

	const actorRole: ReimbursementClaimActor = isClaimant
		? "creator"
		: isExternalApprover && isCurrentApprover
			? "externalApprover"
			: isCurrentApprover
				? "approver"
				: "creator";

	const isApproved = normalizedStatus === "APPROVED";

	return {
		context,
		normalizedStatus,

		isClaimant,
		isInternalUser,
		isInitiator: isInternalInitiator,
		isCurrentApprover,
		isExternalApprover,
		actorRole,

		mode: canEditClaim ? "edit" : "view",
		canEditClaim,
		canSaveDraft: context === "public" && canEditClaim,
		canSubmit: canEditClaim,

		// Claimant never reviews line items. TCS (external approver) has the
		// same per-line approve / reject as the Approver (Dec 2026 change set).
		canReviewLineItems: isInternalUser && canActNow,
		// A claimant filling a fresh claim has nothing to see in these columns.
		// During clarification (guest) they are shown read-only so the
		// claimant can read the approver's remarks.
		hideReviewColumns:
			context === "public" || (context === "guest" && isCreate),

		canApprove: canActNow,
		canClarify: canActNow,
		canComment: isCurrentApprover,
		canViewWorkflow: isInternalUser,
		canViewAudit: isInternalUser,

		canExport: isInternalUser,
		canDownloadPdf: isInternalUser,
		canResendLink:
			(isInternalInitiator || (isInternalUser && isAdmin)) &&
			normalizedStatus === "AWAITING_EX_EMPLOYEE",
		// The initiator (or an administrator) closes an APPROVED claim.
		canClose:
			isApproved &&
			(isInternalInitiator ||
				(isInternalUser && isAdmin) ||
				(MEDICLAIM_BACKEND.externalApproverClose && isExternalApprover)),
		// Administrators and the escalation team.
		canRemind:
			isInternalUser &&
			(isAdmin || isEscalation) &&
			(IN_REVIEW_STATUSES.has(normalizedStatus) ||
				normalizedStatus === "AWAITING_EX_EMPLOYEE" ||
				normalizedStatus === "CLARIFICATION_REQUESTED"),
	};
}

export function useMedicalClaimPermissions({
	context,
	status,
	workflow,
	isInitiator,
	isCreate,
	isAdmin,
	isEscalation,
}: ResolveMedicalClaimPermissionsArgs): MedicalClaimPermissions {
	return useMemo(
		() =>
			resolveMedicalClaimPermissions({
				context,
				status,
				workflow,
				isInitiator,
				isCreate,
				isAdmin,
				isEscalation,
			}),
		[context, status, workflow, isInitiator, isCreate, isAdmin, isEscalation],
	);
}

export default useMedicalClaimPermissions;
