import type { ReactNode } from "react";
import { ClipboardClock } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../components/common/Alert";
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
		content = (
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
				isExportingExcel={claimView.isExportingExcel}
				handleExport={claimView.permissions.canExport ? claimView.handleExport : undefined}
				isPreparingPdf={pdfPreview.isPreparingPdf}
				isDownloadingPdf={claimView.isDownloadingPdf}
				handleViewPdf={claimView.permissions.canDownloadPdf ? pdfPreview.handleViewPdf : undefined}
				handleDownloadPdf={
					claimView.permissions.canDownloadPdf ? claimView.handleDownloadPdf : undefined
				}
				pdfUrl={pdfPreview.pdfUrl}
				onClosePdfPreview={pdfPreview.closePdfPreview}
				canApprove={claimView.canApprove}
				canClarify={claimView.canClarify}
				canReviewLineItems={claimView.canApproveLineItems}
				isExternalApprover={claimView.isExternalApprover}
				approvalActionLoading={claimView.isWorkflowActionLoading}
				onApproveStage={claimView.approveCurrentStage}
				onClarifyStage={claimView.clarifyCurrentStage}
				onLineItemApprove={
					claimView.canApproveLineItems ? claimView.approveLineItem : undefined
				}
				onLineItemUnapprove={
					claimView.canApproveLineItems ? claimView.unapproveLineItem : undefined
				}
				onLineItemRemarksSave={
					claimView.canApproveLineItems ? claimView.saveLineItemRemarks : undefined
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
		);

	}

	const pageTitle = claimView.referenceNumber
		? `Medical Claim ${claimView.referenceNumber}`
		: "Medical Claim";

	return (
		<PageSectionLayout>
			<PageHeader
				headerText="Medical Claim Details"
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
