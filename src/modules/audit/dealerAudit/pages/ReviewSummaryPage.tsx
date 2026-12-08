// modules/audit/dealerAudit/pages/ReviewSummaryPage.tsx
//
// Reviewer's last step: decision tiles, dealer vs reviewer by section and ONE
// primary action. Items marked "Not accepted" go back to the dealer in a single
// clarification; otherwise the audit is sent for approval.
// Scores are held until here: the action sends them all first.

import { MessageSquareWarning, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import type { PageNavigationProps } from "../../../../components/ui/PageNavigation/pageNavigation.types";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { flattenChecklistItems } from "../../shared/execution/audit-execution.utils.ts";
import AuditSubmissionSummary from "../../shared/execution/components/AuditSubmissionSummary";
import {
	DiscardChangesDialog,
	ReportApprovalButtons,
} from "../components/AuditWorkflowActions";
import {
	ConfirmActionDialog,
	RaiseClarificationDialog,
} from "../components/AuditWorkflowDialogs";
import {
	PageError,
	PageLoading,
	PageNoAccess,
} from "../components/AuditPageStates";
import { ScoreOverview } from "../components/AuditReviewSections";
import {
	dealerCycleContent as content,
	formatCycleMessage,
} from "../content/dealer-cycle.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { validateReviewForSubmission } from "../schemas/dealer-audit.schemas.ts";
import { useAuditPermissions } from "../hooks/useDealerAuditAccess";
import {
	useGenerateReport,
	useRaiseClarification,
	useSendForApproval,
	useSendReviewDrafts,
	useSubmitReview,
} from "../hooks/useDealerAuditMutations";
import {
	useDealerAudit,
	useDealerAuditChecklist,
} from "../hooks/useDealerAudits";
import {
	reviewDrafts,
	useReviewDraftSections,
} from "../hooks/useReviewItemDraft";
import {
	getClarificationCandidates,
	getDeficiencies,
} from "../utils/dealer-cycle.logic.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";

const text = content.reviewScreens;

export default function ReviewSummaryPage() {
	const { auditId } = useParams();
	const navigate = useNavigate();
	const auditQuery = useDealerAudit(auditId);
	const checklistQuery = useDealerAuditChecklist(auditId);
	const audit = auditQuery.data;
	const permissions = useAuditPermissions(audit);
	const submitReview = useSubmitReview();
	const generateReport = useGenerateReport();
	const sendForApproval = useSendForApproval();
	const raiseClarification = useRaiseClarification();
	const sendDrafts = useSendReviewDrafts();
	const [dialog, setDialog] = useState<
		"approval" | "clarification" | "discard" | null
	>(null);

	const serverSections = useMemo(
		() => checklistQuery.data?.sections ?? [],
		[checklistQuery.data],
	);
	const sections = useReviewDraftSections(auditId ?? "", serverSections);
	const items = useMemo(() => flattenChecklistItems(sections), [sections]);
	const validation = useMemo(() => validateReviewForSubmission(items), [items]);
	const clarifications = useMemo(
		() => getClarificationCandidates(items),
		[items],
	);

	const listPath = auditId
		? DEALER_AUDIT_ROUTES.execution.checklist(auditId)
		: DEALER_AUDIT_ROUTES.reviewQueue;
	const navigation: PageNavigationProps = {
		variant: "breadcrumbs",
		ariaLabel: "Review summary navigation",
		breadcrumbs: [
			{ label: "Home Screen", href: "/" },
			{ label: "Review queue", href: DEALER_AUDIT_ROUTES.reviewQueue },
			...(auditId ? [{ label: "Checklist", href: listPath }] : []),
			{ label: text.summary },
		],
		separator: "›",
	};
	const header = (
		<>
			<PageNavigation {...navigation} />
			<PageHeader
				headerText={text.summary}
				subtitleText={
					audit
						? `${[audit.dealerName, audit.location].filter(Boolean).join(", ")} · ${formatPeriodLabel(audit.period)}`
						: undefined
				}
			/>
		</>
	);

	if (auditQuery.isLoading || checklistQuery.isLoading) {
		return (
			<PageSectionLayout className="audit-page">
				<PageLoading />
			</PageSectionLayout>
		);
	}
	if (
		auditQuery.isError ||
		checklistQuery.isError ||
		!audit ||
		!checklistQuery.data
	) {
		return (
			<PageSectionLayout className="audit-page">
				{header}
				<PageError
					message={getAuditActionErrorMessage(
						auditQuery.error ?? checklistQuery.error,
						"audit",
					)}
					onRetry={() => {
						void auditQuery.refetch();
						void checklistQuery.refetch();
					}}
				/>
			</PageSectionLayout>
		);
	}
	// Our own action moves the audit on; don't flash "no access" before leaving.
	const isLeaving = sendForApproval.isSuccess || raiseClarification.isSuccess;
	if (!permissions.canReview && !permissions.canSubmitReview && !isLeaving) {
		return (
			<PageSectionLayout className="audit-page">
				{header}
				<PageNoAccess />
			</PageSectionLayout>
		);
	}

	// Unsent changes mean the review has to be submitted (again).
	const isSubmitted = audit.reviewSubmitted && !reviewDrafts.has(audit.id);
	const isBusy =
		sendDrafts.isPending ||
		submitReview.isPending ||
		generateReport.isPending ||
		sendForApproval.isPending ||
		raiseClarification.isPending;
	const needsClarification =
		!isSubmitted &&
		permissions.canRaiseClarification &&
		clarifications.length > 0;
	const accepted = items.filter(
		(item) => item.review?.decision === "ACCEPTED",
	).length;
	const clarificationRemarks = clarifications
		.filter((item) => item.review?.remarks)
		.map((item) => `${item.sequence}. ${item.review?.remarks}`)
		.join("\n");

	// One tap: submit the review, build the report and send it. If a later step
	// fails, the page shows the report buttons so it can be finished from there.
	const handleSendForApproval = async (): Promise<void> => {
		const sent = await sendDrafts.mutateAsync(audit.id);
		// Already submitted when a later step failed and the user retries.
		if (sent > 0 || !audit.reviewSubmitted) {
			await submitReview.mutateAsync({
				auditId: audit.id,
				version: audit.version,
			});
		}
		await generateReport.mutateAsync(audit.id);
		await sendForApproval.mutateAsync(audit.id);
		void navigate(DEALER_AUDIT_ROUTES.reviewQueue);
	};

	return (
		<PageSectionLayout className="audit-page">
			{header}

			<div className="audit-stack">
				<MetricGrid aria-label={text.summary}>
					<MetricCard
						label={text.accepted}
						value={String(accepted)}
						tone="success"
					/>
					<MetricCard
						label={text.notAccepted}
						value={String(clarifications.length)}
						tone="warning"
					/>
					<MetricCard
						label={text.deficient}
						value={String(getDeficiencies(items).length)}
						tone="danger"
					/>
				</MetricGrid>

				{!validation.valid && !needsClarification ? (
					<AuditSubmissionSummary
						result={validation}
						heading="Finish these items first"
						onJumpToItem={(itemId) =>
							navigate(DEALER_AUDIT_ROUTES.execution.item(audit.id, itemId))
						}
					/>
				) : null}

				<ScoreOverview
					sections={sections}
					title={text.comparison}
					showReviewer
					showFinal={false}
				/>

				{needsClarification ? (
					<Alert
						type="banner"
						variant="warning"
						title={formatCycleMessage(text.willClarify, {
							count: clarifications.length,
						})}
					/>
				) : audit.openClarificationCount > 0 ? (
					<Alert
						type="banner"
						variant="warning"
						title={content.reviewSummary.openClarifications}
					/>
				) : (
					<Alert type="banner" variant="info" title={text.willApprove} />
				)}

				<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&_button]:w-full sm:[&_button]:w-auto">
					<Button
						type="button"
						text={content.stepper.cancel}
						appearance="standard"
						variant="secondary"
						size="lg"
						disabled={isBusy}
						onClick={() =>
							reviewDrafts.has(audit.id)
								? setDialog("discard")
								: void navigate(DEALER_AUDIT_ROUTES.reviewQueue)
						}
					/>
					<Button
						type="button"
						text={content.stepper.backToChecklist}
						appearance="standard"
						variant="outline"
						size="lg"
						disabled={isBusy}
						onClick={() => void navigate(listPath)}
					/>
					{needsClarification ? (
						<Button
							type="button"
							text={text.raise}
							Icon={MessageSquareWarning}
							appearance="standard"
							variant="brand"
							size="lg"
							disabled={isBusy}
							onClick={() => setDialog("clarification")}
						/>
					) : isSubmitted ? (
						<ReportApprovalButtons
							audit={audit}
							onSent={() => navigate(DEALER_AUDIT_ROUTES.reviewQueue)}
						/>
					) : (
						<Button
							type="button"
							text={text.sendForApproval}
							Icon={Send}
							appearance="standard"
							variant="brand"
							size="lg"
							disabled={
								isBusy ||
								!permissions.canSubmitReview ||
								!validation.valid ||
								audit.openClarificationCount > 0
							}
							onClick={() => setDialog("approval")}
						/>
					)}
				</div>
			</div>

			<ConfirmActionDialog
				open={dialog === "approval"}
				title="Send for approval?"
				description={
					sendDrafts.progress
						? formatCycleMessage(content.stepper.sending, sendDrafts.progress)
						: "The report is generated and sent to the approver. You cannot change scores while it is with them."
				}
				confirmText={text.sendForApproval}
				onClose={() => setDialog(null)}
				onConfirm={handleSendForApproval}
			/>
			{/* Stays open with the text kept if the request fails. */}
			<RaiseClarificationDialog
				open={dialog === "clarification"}
				items={items}
				initialRemarks={clarificationRemarks}
				onClose={() => setDialog(null)}
				onSubmit={async (values) => {
					await sendDrafts.mutateAsync(audit.id);
					await raiseClarification.mutateAsync({
						auditId: audit.id,
						version: audit.version,
						itemIds: values.itemIds,
						remarks: values.remarks,
					});
					void navigate(DEALER_AUDIT_ROUTES.reviewQueue);
				}}
			/>

			<DiscardChangesDialog
				open={dialog === "discard"}
				onClose={() => setDialog(null)}
				onDiscard={() => {
					reviewDrafts.clear(audit.id);
					void navigate(DEALER_AUDIT_ROUTES.reviewQueue);
				}}
			/>
		</PageSectionLayout>
	);
}
