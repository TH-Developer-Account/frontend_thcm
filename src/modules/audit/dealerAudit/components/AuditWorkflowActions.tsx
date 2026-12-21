// modules/audit/dealerAudit/components/AuditWorkflowActions.tsx
//
// Every workflow action a user may take on one audit, with its confirmation
// dialog. Which buttons appear comes ONLY from the audit-scoped permissions;
// the backend re-checks each one.
//
// Validation always runs against server-confirmed data (the checklist
// query), never unsaved drafts.

import {
	BadgeCheck,
	CalendarClock,
	ChevronLeft,
	ChevronRight,
	ClipboardCheck,
	FileText,
	MessageSquareWarning,
	Play,
	RefreshCcw,
	Send,
	UserCog,
	XCircle,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import Button from "../../../../components/common/Button";
import { dealerAuditContent as content } from "../content/dealer-audit.content.ts";
import { dealerCycleContent } from "../content/dealer-cycle.content.ts";
import type { DealerAuditPermissions } from "../utils/dealer-audit.permissions.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { validateAuditForSubmission } from "../schemas/dealer-audit.schemas.ts";
import type {
	DealerAudit,
	DealerAuditChecklistItem,
} from "../types/dealer-audit.types.ts";
import type { AuditValidationResult } from "../../shared/execution/audit-execution.validation.ts";
import {
	useApproveAudit,
	useGenerateReport,
	useSendForApproval,
	useRaiseClarification,
	useReAudit,
	useChangeDueDate,
	useReassignReviewer,
	useRejectAudit,
	useStartReview,
	useSubmitAudit,
} from "../hooks/useDealerAuditMutations";
import { reviewDrafts } from "../hooks/useReviewItemDraft";
import AuditSubmissionSummary from "../../shared/execution/components/AuditSubmissionSummary";
import {
	ApproveAuditDialog,
	ConfirmActionDialog,
	RaiseClarificationDialog,
	ReAuditDialog,
	ReassignReviewerDialog,
	RejectAuditDialog,
} from "./AuditWorkflowDialogs";

const text = content.ui.actions;

type OpenDialog =
	| "SUBMIT_SELF"
	| "START_REVIEW"
	| "CLARIFICATION"
	| "APPROVE"
	| "REJECT"
	| "REASSIGN"
	| "RE_AUDIT"
	| "DUE_DATE"
	| null;

interface ValidationState {
	heading: string;
	result: AuditValidationResult;
}

interface AuditWorkflowActionsProps {
	audit: DealerAudit;
	/** Server-confirmed items; undefined while the checklist loads. */
	items: readonly DealerAuditChecklistItem[] | undefined;
	permissions: DealerAuditPermissions;
	onOpenChecklist: () => void;
	onOpenReport: () => void;
	onJumpToItem: (itemId: string) => void;
	onReAuditCreated: (auditId: string) => void;
}

const stepText = dealerCycleContent.stepper;

/** Confirms "Cancel": unsent work is deleted. */
export function DiscardChangesDialog({
	open,
	onClose,
	onDiscard,
}: {
	open: boolean;
	onClose: () => void;
	onDiscard: () => void;
}) {
	return (
		<ConfirmActionDialog
			open={open}
			title={stepText.discardTitle}
			description={stepText.discardBody}
			confirmText={stepText.discardConfirm}
			variant="danger"
			onClose={onClose}
			onConfirm={async () => onDiscard()}
		/>
	);
}

interface ItemStepFooterProps {
	/** null on the first parameter, where the button is Cancel. */
	onPrevious: (() => void) | null;
	/** null on the last parameter, where the button is Review & submit. */
	onNext: (() => void) | null;
	onCancel: () => void;
	/** Omitted when there is nothing to submit (read-only). */
	onReview?: () => void;
	reviewLabel?: string;
	/** Short note between the buttons (wide screens). */
	hint?: ReactNode;
}

/** Footer used on every parameter screen, dealer and reviewer. */
export function ItemStepFooter({
	onPrevious,
	onNext,
	onCancel,
	onReview,
	reviewLabel = stepText.review,
	hint,
}: ItemStepFooterProps) {
	return (
		<div className="audit-step-footer">
			<Button
				type="button"
				text={onPrevious ? stepText.previous : stepText.cancel}
				Icon={onPrevious ? ChevronLeft : undefined}
				appearance="standard"
				variant="outline"
				size="lg"
				onClick={onPrevious ?? onCancel}
			/>
			<div className="audit-step-footer-hint">{hint}</div>
			{onNext ? (
				<Button
					type="button"
					text={stepText.next}
					Icon={ChevronRight}
					iconPosition="right"
					appearance="standard"
					variant="brand"
					size="lg"
					onClick={onNext}
				/>
			) : onReview ? (
				<Button
					type="button"
					text={reviewLabel}
					Icon={Send}
					iconPosition="right"
					appearance="standard"
					variant="brand"
					size="lg"
					onClick={onReview}
				/>
			) : null}
		</div>
	);
}

/** Shown after the review is submitted: generate the report, then send it. */
export function ReportApprovalButtons({
	audit,
	onSent,
}: {
	audit: DealerAudit;
	onSent?: () => void;
}) {
	const generate = useGenerateReport();
	const send = useSendForApproval();
	const [isConfirmOpen, setIsConfirmOpen] = useState(false);
	const hasReport = Boolean(audit.reportGeneratedAt);

	return (
		<>
			<Button
				type="button"
				text={hasReport ? "Regenerate report" : "Generate report"}
				Icon={FileText}
				appearance="standard"
				variant={hasReport ? "outline" : "brand"}
				loading={generate.isPending}
				onClick={() => generate.mutate(audit.id)}
			/>
			<Button
				type="button"
				text="Send for approval"
				Icon={Send}
				appearance="standard"
				variant="brand"
				disabled={!hasReport || generate.isPending}
				onClick={() => setIsConfirmOpen(true)}
			/>
			{generate.isError ? (
				<p className="form-error-text w-full" role="alert">
					The report could not be generated. Please try again.
				</p>
			) : null}
			<ConfirmActionDialog
				open={isConfirmOpen}
				title="Send for approval?"
				description="The approver will check the report. You cannot change scores while it is with them."
				confirmText="Send for approval"
				onClose={() => setIsConfirmOpen(false)}
				onConfirm={async () => {
					await send.mutateAsync(audit.id);
					onSent?.();
				}}
			/>
		</>
	);
}

export default function AuditWorkflowActions({
	audit,
	items,
	permissions,
	onOpenChecklist,
	onOpenReport,
	onJumpToItem,
	onReAuditCreated,
}: AuditWorkflowActionsProps) {
	const navigate = useNavigate();
	const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
	const [validation, setValidation] = useState<ValidationState | null>(null);
	const close = (): void => setOpenDialog(null);

	const { mutateAsync: submitAudit } = useSubmitAudit();
	const { mutateAsync: startReview } = useStartReview();
	const { mutateAsync: raiseClarification } = useRaiseClarification();
	const { mutateAsync: approveAudit } = useApproveAudit();
	const { mutateAsync: rejectAudit } = useRejectAudit();
	const { mutateAsync: reassignReviewer } = useReassignReviewer();
	const { mutateAsync: reAudit } = useReAudit();
	const { mutateAsync: changeDueDate } = useChangeDueDate();

	// Unsent scores must go out (from the review summary) before the report.
	const isReviewSubmitted =
		audit.reviewSubmitted && !reviewDrafts.has(audit.id);
	const checklistItems = useMemo(() => items ?? [], [items]);
	const hasChecklist = items !== undefined;

	const canStartReview =
		permissions.canReview &&
		(audit.status === "SUBMITTED" || audit.status === "RESUBMITTED");
	const canContinueChecklist =
		permissions.canEditSelfAssessment ||
		(permissions.canReview && audit.status === "UNDER_REVIEW");

	// Only an overdue audit that nobody has reviewed yet can be given more
	// time; the server checks this again.
	const isOverdue =
		audit.dueAt !== null &&
		new Date(audit.dueAt).getTime() < Date.now() &&
		(audit.status === "DRAFT" ||
			audit.status === "IN_PROGRESS" ||
			audit.status === "SUBMITTED");
	const canChangeDueDate = permissions.canChangeDueDate && isOverdue;

	const handleSubmitSelfAssessment = (): void => {
		const result = validateAuditForSubmission(checklistItems, audit.status);
		if (!result.valid) {
			setValidation({ heading: text.submitSelfBlocked, result });
			return;
		}
		setValidation(null);
		setOpenDialog("SUBMIT_SELF");
	};

	return (
		<div className="space-y-3">
			{validation ? (
				<AuditSubmissionSummary
					result={validation.result}
					heading={validation.heading}
					onJumpToItem={onJumpToItem}
				/>
			) : null}

			<div className="flex flex-wrap items-center gap-2">
				{canContinueChecklist ? (
					<Button
						type="button"
						text={
							permissions.canReview ? text.continueReview : text.openChecklist
						}
						Icon={ClipboardCheck}
						appearance="standard"
						variant="outline"
						onClick={onOpenChecklist}
					/>
				) : null}

				{permissions.canSubmitSelfAssessment ? (
					<Button
						type="button"
						text={text.submitSelf}
						Icon={Send}
						appearance="standard"
						variant="brand"
						disabled={!hasChecklist}
						onClick={handleSubmitSelfAssessment}
					/>
				) : null}

				{canStartReview ? (
					<Button
						type="button"
						text={text.startReview}
						Icon={Play}
						appearance="standard"
						variant="brand"
						onClick={() => setOpenDialog("START_REVIEW")}
					/>
				) : null}

				{permissions.canSubmitReview && isReviewSubmitted ? (
					<ReportApprovalButtons audit={audit} />
				) : null}

				{permissions.canSubmitReview && !isReviewSubmitted ? (
					<Button
						type="button"
						text="Review summary"
						Icon={Send}
						appearance="standard"
						variant="brand"
						onClick={() =>
							navigate(DEALER_AUDIT_ROUTES.audits.reviewSummary(audit.id))
						}
					/>
				) : null}

				{/* Reviewers send clarifications from the review summary; this is the
				    approver's send-back. */}
				{permissions.canRaiseClarification && !permissions.canSubmitReview ? (
					<Button
						type="button"
						text={text.requestClarification}
						Icon={MessageSquareWarning}
						appearance="standard"
						variant="warning-soft"
						disabled={!hasChecklist}
						onClick={() => setOpenDialog("CLARIFICATION")}
					/>
				) : null}

				{permissions.canApprove ? (
					<Button
						type="button"
						text={text.approve}
						Icon={BadgeCheck}
						appearance="standard"
						variant="success"
						onClick={() => setOpenDialog("APPROVE")}
					/>
				) : null}

				{permissions.canReassignReviewer ? (
					<Button
						type="button"
						text={text.reassign}
						Icon={UserCog}
						appearance="standard"
						variant="outline"
						onClick={() => setOpenDialog("REASSIGN")}
					/>
				) : null}

				{permissions.canReAudit ? (
					<Button
						type="button"
						text={text.reAudit}
						Icon={RefreshCcw}
						appearance="standard"
						variant="outline"
						onClick={() => setOpenDialog("RE_AUDIT")}
					/>
				) : null}

				{canChangeDueDate ? (
					<Button
						type="button"
						text="Change due date"
						Icon={CalendarClock}
						appearance="standard"
						variant="outline"
						onClick={() => setOpenDialog("DUE_DATE")}
					/>
				) : null}

				{permissions.canDownloadReport ? (
					<Button
						type="button"
						text={text.viewReport}
						Icon={FileText}
						appearance="standard"
						variant="outline"
						onClick={onOpenReport}
					/>
				) : null}

				{/* Irreversible actions sit apart from the routine ones. */}
				{permissions.canReject ? (
					<span className="ml-auto">
						<Button
							type="button"
							text={text.reject}
							Icon={XCircle}
							appearance="standard"
							variant="danger-soft"
							onClick={() => setOpenDialog("REJECT")}
						/>
					</span>
				) : null}
			</div>

			<ConfirmActionDialog
				open={openDialog === "SUBMIT_SELF"}
				title={text.confirm.submitSelfTitle}
				description={text.confirm.submitSelfDescription}
				confirmText={text.submitSelf}
				onClose={close}
				onConfirm={async () => {
					await submitAudit({ auditId: audit.id, version: audit.version });
				}}
			/>
			<ConfirmActionDialog
				open={openDialog === "START_REVIEW"}
				title={text.confirm.startReviewTitle}
				description={text.confirm.startReviewDescription}
				confirmText={text.startReview}
				onClose={close}
				onConfirm={async () => {
					await startReview(audit.id);
					// Go straight to the parameters; no stop on the detail screen.
					onOpenChecklist();
				}}
			/>
			<RaiseClarificationDialog
				open={openDialog === "CLARIFICATION"}
				items={checklistItems}
				onClose={close}
				onSubmit={async (values) => {
					await raiseClarification({
						auditId: audit.id,
						version: audit.version,
						itemIds: values.itemIds,
						remarks: values.remarks,
					});
				}}
			/>
			<ApproveAuditDialog
				open={openDialog === "APPROVE"}
				onClose={close}
				onSubmit={async (values) => {
					await approveAudit({
						auditId: audit.id,
						version: audit.version,
						remarks: values.remarks,
					});
				}}
			/>
			<RejectAuditDialog
				open={openDialog === "REJECT"}
				onClose={close}
				onSubmit={async (values) => {
					await rejectAudit({
						auditId: audit.id,
						version: audit.version,
						reason: values.reason,
					});
				}}
			/>
			<ReassignReviewerDialog
				open={openDialog === "REASSIGN"}
				currentReviewerId={audit.assignedReviewer?.id ?? null}
				onClose={close}
				onSubmit={async (values) => {
					await reassignReviewer({
						auditId: audit.id,
						reviewerId: values.reviewerId,
						reason: values.reason,
					});
				}}
			/>
			<ReAuditDialog
				open={openDialog === "DUE_DATE"}
				onClose={close}
				formId="due-date-form"
				title="Change due date"
				description="Give the dealer more time. If the audit was already scored 0 for being late, it goes back to the dealer to complete."
				confirmText="Change due date"
				onSubmit={async (values) => {
					await changeDueDate({
						auditId: audit.id,
						reason: values.reason,
						dueDate: values.dueDate,
					});
				}}
			/>
			<ReAuditDialog
				open={openDialog === "RE_AUDIT"}
				onClose={close}
				onSubmit={async (values) => {
					const created = await reAudit({
						auditId: audit.id,
						reason: values.reason,
						dueDate: values.dueDate,
					});
					onReAuditCreated(created.id);
				}}
			/>
		</div>
	);
}
