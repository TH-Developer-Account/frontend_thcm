import type { ReactNode } from "react";
import { BellRing, ClipboardClock, Eye, FileDown, FileSpreadsheet } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../components/common/Alert";
import ActionMenu, { type ActionMenuItem } from "../../../components/common/ActionMenu";
import Button from "../../../components/common/Button";
import { CardEmpty } from "../../../components/ui/CardSkeleton";
import { PageHeader } from "../../../components/ui/PageHeader";
import { AuditLogSection } from "../../../components/ui/audit";
import { CommentsSection } from "../../../components/ui/comments";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import { ApprovalWorkflowTableContent } from "../../workflows";
import ReimbursementClaimForm from "../components/ReimbursementClaimForm";
import { useMedicalClaimView } from "../hooks/useMedicalClaimView";
import { useMedicalClaimPdfPreview } from "../hooks/useMedicalClaimPdfPreview";
import type { ReimbursementClaimFormMode } from "../types/reimbursementClaim.types";
import { ClaimSlaBanner, RejectedLinesBanner } from "../components/ClaimReviewBanners";
import RetireeContactCard from "../components/RetireeContactCard";
import { MEDICLAIM_BACKEND } from "../utils/mediclaimBackend.config";
import { formatDateTime } from "../utils/claimReview.constants";

/** Comments are hidden for now. Set to true to show the section again. */
const SHOW_COMMENTS = false;

type ReimbursementPageProps = {
	mode?: ReimbursementClaimFormMode;
	refreshKey?: string | number;
};

/** THCM claim detail: review, line-item approval, workflow, close, export. */
const ReimbursementPage = ({ mode, refreshKey = 0 }: ReimbursementPageProps) => {
	const navigate = useNavigate();

	const {
		claimId = "",
		medicalClaimId = "",
		id = "",
	} = useParams<{
		claimId?: string;
		medicalClaimId?: string;
		id?: string;
	}>();

	const resolvedClaimId = claimId || medicalClaimId || id;
	const claimView = useMedicalClaimView({ claimId: resolvedClaimId });
	const pdfPreview = useMedicalClaimPdfPreview(resolvedClaimId);

	let content: ReactNode;

	if (!resolvedClaimId) {
		content = (
			<Alert
				variant="error"
				title="Claim not found"
				description="Medical claim ID is missing from the address."
			/>
		);
	} else if (claimView.isLoading) {
		content = (
			<p role="status" className="px-4 py-10 text-center text-sm text-fg-muted">
				Loading medical claim…
			</p>
		);
	} else if (claimView.isError || !claimView.detail) {
		content = (
			<div className="flex flex-col items-start gap-3">
				<Alert
					variant="error"
					title="Unable to load this medical claim"
					description={getApiErrorMessage(
						claimView.error,
						"Unable to load this medical claim. Please try again.",
					)}
				/>
				<Button
					type="button"
					text="Retry"
					size="sm"
					appearance="standard"
					variant="outline"
					onClick={() => void claimView.refresh()}
				/>
			</div>
		);
	} else {
		// Line-item review: approve / reject per line stays on screen; ONE call
		// carries every line + the claim action (approve / reject / clarify).
		const useDecision =
			MEDICLAIM_BACKEND.claimDecisionEndpoint &&
			(claimView.canApprove || claimView.canClarify);
		const detail = claimView.detail;
		const isRecommended = detail.status === "RECOMMENDED_FOR_PAYMENT";
		content = (
			<div className="flex flex-col gap-3">
				<ClaimSlaBanner
					review={claimView.review}
					isReviewer={Boolean(claimView.review?.canDecide)}
				/>
				{claimView.review?.actingAsEscalation ? (
					<Alert
						type="banner"
						variant="warning"
						title="You are deciding as the escalation team"
						description={`This claim is waiting on ${
							claimView.review.pendingApprovers.map((approver) => approver.name).join(", ") ||
							"the approver"
						}. Your decision replaces theirs for this stage and is recorded under your name. The TCS stage stays with TCS.`}
					/>
				) : null}
				{isRecommended && !claimView.review?.canDecide ? (
					<Alert
						type="banner"
						variant="info"
						title="Recommended for payment"
						description="The Approver approved this claim. It is now with TCS for the final approval."
					/>
				) : null}
				<RejectedLinesBanner lines={claimView.rejectedLines} />
				{/* Employee details + contacts once, here; the form doesn't repeat them. */}
				<RetireeContactCard
					values={claimView.initialValues}
					profile={claimView.retireeProfile}
				/>
			<ReimbursementClaimForm
				claimId={resolvedClaimId}
				referenceNumber={claimView.referenceNumber}
				// Staff never edit claimant data — view mode unless a page forces it.
				mode={mode ?? claimView.mode}
				canEdit={claimView.canEdit}
				actorRole={claimView.actorRole}
				initialValues={claimView.initialValues}
				initialLineItems={claimView.initialLineItems}
				gradeOptions={claimView.gradeOptions}
				statusLabel={claimView.detail.status ?? undefined}
				correctionReason={claimView.correctionReason}
				eligibilityPendingAmount={claimView.eligibilityPendingAmount}
				// Approvers decide on over-limit claims; never block in staff view.
				enforceEligibilityLimit={false}
				hideEmployeeDetails
				// Export (PDF / Excel) is in the page header; the form only
				// shows the PDF preview dialog.
				pdfUrl={pdfPreview.pdfUrl}
				onClosePdfPreview={pdfPreview.closePdfPreview}
				canApprove={claimView.canApprove}
				canClarify={claimView.canClarify}
				canReviewLineItems={claimView.canApproveLineItems}
				isExternalApprover={claimView.isExternalApprover}
				approvalActionLoading={claimView.isWorkflowActionLoading}
				onDecision={useDecision ? claimView.submitDecision : undefined}
				isFinalStage={claimView.isFinalStage}
				unlimited={claimView.unlimited}
				pastClaims={claimView.pastClaims}
				spouseCovered={claimView.spouseCovered}
				onApproveStage={useDecision ? undefined : claimView.approveCurrentStage}
				onClarifyStage={useDecision ? undefined : claimView.clarifyCurrentStage}
				onLineItemApprove={
					!useDecision && claimView.canApproveLineItems
						? claimView.approveLineItem
						: undefined
				}
				onLineItemUnapprove={
					!useDecision && claimView.canApproveLineItems
						? claimView.unapproveLineItem
						: undefined
				}
				onLineItemRemarksSave={
					!useDecision && claimView.canApproveLineItems
						? claimView.saveLineItemRemarks
						: undefined
				}
				// Approve / clarify / close sit in the right-hand column.
				actionsInSide
				canClose={claimView.canClose}
				onCloseClaim={claimView.canClose ? claimView.closeClaim : undefined}
				isClosing={claimView.isClosing}
				actionText={claimView.actionText}
				hospitalisationSummary={claimView.hospitalisationSummary}
				subLimits={claimView.subLimits}
				workflowSection={
					claimView.workflowStages.length > 0 ? (
						<ApprovalWorkflowTableContent
							stages={claimView.workflowStages}
							showEmptyState={false}
						/>
					) : (
						<CardEmpty
							title="No applicable workflow found"
							description="No workflow stages are available for this claim."
							Icon={ClipboardClock}
						/>
					)
				}
				commentsSection={
					SHOW_COMMENTS && claimView.canShowCommentSection ? (
						<CommentsSection
							subjectType="MEDICAL_CLAIM"
							subjectId={resolvedClaimId}
							approvalId={claimView.commentContext.approvalId}
							canComment={claimView.commentContext.canComment}
							mentionableUsers={claimView.commentContext.mentionableUsers}
							ccEmails={claimView.commentContext.ccEmails}
							currentUserId={claimView.currentUserId}
							refreshKey={refreshKey}
							emptyTitle="No comments yet"
							emptyDescription="Comments about this medical claim will appear here."
						/>
					) : undefined
				}
				auditSection={
					<AuditLogSection
						subjectType="MEDICAL_CLAIM"
						subjectId={resolvedClaimId}
						entityName="medical claim"
						refreshKey={refreshKey}
						emptyTitle="No medical claim activity yet"
						emptyDescription="Medical claim activity will appear here."
					/>
				}
				onBack={() => navigate(-1)}
			/>
			</div>
		);

	}

	const pageTitle = claimView.referenceNumber
		? `Medical Claim ${claimView.referenceNumber}`
		: "Medical Claim";

	// Export menu in the page header: View PDF, Download PDF, Excel.
	const canPdf = Boolean(claimView.detail) && claimView.permissions.canDownloadPdf;
	const exportActions: ActionMenuItem<string>[] = [
		...(canPdf
			? [
					{
						id: "view-pdf",
						label: pdfPreview.isPreparingPdf ? "Preparing…" : "View PDF",
						Icon: Eye,
						onClick: () => void pdfPreview.handleViewPdf(),
						disabled: pdfPreview.isPreparingPdf || claimView.isDownloadingPdf,
					},
					{
						id: "download-pdf",
						label: claimView.isDownloadingPdf ? "Downloading…" : "Download PDF",
						Icon: FileDown,
						onClick: () => void claimView.handleDownloadPdf(),
						disabled: claimView.isDownloadingPdf || pdfPreview.isPreparingPdf,
					},
				]
			: []),
		...(claimView.detail && claimView.permissions.canExport
			? [
					{
						id: "export-excel",
						label: claimView.isExportingExcel ? "Exporting…" : "Excel",
						Icon: FileSpreadsheet,
						onClick: () => void claimView.handleExport(),
						disabled: Boolean(claimView.isExportingExcel),
					},
				]
			: []),
	];

	return (
		<PageSectionLayout>
			<PageHeader
				headerText="Medical Claim Details"
				headerChildren={
					claimView.permissions.canRemind || exportActions.length ? (
						<div className="flex items-start gap-2">
						{claimView.permissions.canRemind ? (
						<div className="flex flex-col items-end gap-0.5">
							<Button
								type="button"
								text={claimView.isReminding ? "Sending…" : "Send reminder"}
								Icon={BellRing}
								size="sm"
								appearance="standard"
								variant="outline"
								disabled={claimView.isReminding}
								isTooltip="Email whoever this claim is waiting on, to expedite it."
								onClick={() => void claimView.remindClaim()}
							/>
							{claimView.review?.lastReminderAt ||
							(claimView.detail?.meta as { lastReminderAt?: string } | null | undefined)
								?.lastReminderAt ? (
								<span className="text-xs text-muted">
									Last reminder{" "}
									{formatDateTime(
										claimView.review?.lastReminderAt ??
											(claimView.detail?.meta as { lastReminderAt?: string })
												.lastReminderAt,
									)}
								</span>
							) : null}
						</div>
						) : null}
						{exportActions.length && resolvedClaimId ? (
							<ActionMenu
								size="sm"
								row={resolvedClaimId}
								actions={exportActions}
								ariaLabel="Export this claim"
								triggerLabel="Export"
								triggerVariant="brand"
							/>
						) : null}
						</div>
					) : undefined
				}
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Medical claim location",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "Medical Reimbursement", href: "/medi-claim/listing" },
						{ label: pageTitle },
					],
					separator: "›",
				}}
			/>
			{content}
		</PageSectionLayout>
	);
};

export default ReimbursementPage;
