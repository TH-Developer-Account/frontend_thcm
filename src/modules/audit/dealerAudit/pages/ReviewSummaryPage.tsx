// modules/audit/dealerAudit/pages/ReviewSummaryPage.tsx
//
// Reviewer's last step: decision tiles, every score change with its reason and
// ONE primary action. Items marked "Not accepted" are sent to the dealer in a
// single request from here; otherwise the review goes for approval.
// Validation runs on server-confirmed checklist data.

import { MessageSquareWarning, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import TextareaInput from "../../../../components/forms/TextareaInput";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils";
import { AUDIT_EXECUTION_RULES } from "../../shared/execution/audit-execution.config";
import type { ReviewerItemDecision } from "../../shared/shared.audit.types";
import { flattenChecklistItems } from "../../shared/execution/audit-execution.utils";
import AuditSubmissionSummary from "../../shared/execution/components/AuditSubmissionSummary";
import { ConfirmActionDialog } from "../components/AuditWorkflowDialogs";
import { ReportApprovalButtons } from "../components/AuditWorkflowActions";
import {
	PageError,
	PageLoading,
	PageNoAccess,
} from "../cycle/components/AuditPageStates";
import {
	ScoreChangeList,
	ScoreOverview,
} from "../cycle/components/AuditReviewSections";
import { dealerCycleContent as content } from "../cycle/dealer-cycle.content";
import { getClarificationCandidates } from "../cycle/dealer-cycle.logic";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes";
import { validateReviewForSubmission } from "../dealer-audit.schemas";
import { useAuditPermissions } from "../hooks/useDealerAuditAccess";
import {
	useGenerateReport,
	useRaiseClarification,
	useSendForApproval,
	useSubmitReview,
} from "../hooks/useDealerAuditMutations";
import { useDealerAudit, useDealerAuditChecklist } from "../hooks/useDealerAudits";

const text = content.reviewSummary;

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
	const [confirming, setConfirming] = useState<"approval" | "clarification" | null>(null);
	/** null = untouched, so the item remarks are used as the starting text. */
	const [question, setQuestion] = useState<string | null>(null);

	const sections = checklistQuery.data?.sections;
	const items = useMemo(() => (sections ? flattenChecklistItems(sections) : []), [sections]);
	const validation = useMemo(() => validateReviewForSubmission(items), [items]);
	const clarifications = useMemo(() => getClarificationCandidates(items), [items]);

	const back = (
		<PageNavigation
			variant="button"
			direction="back"
			ariaLabel="Back"
			to={auditId ? DEALER_AUDIT_ROUTES.audits.detail(auditId) : DEALER_AUDIT_ROUTES.reviewQueue}
		/>
	);

	if (auditQuery.isLoading || checklistQuery.isLoading) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				<PageLoading />
			</PageSectionLayout>
		);
	}
	if (auditQuery.isError || checklistQuery.isError || !audit || !sections) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				{back}
				<PageError
					message={getAuditActionErrorMessage(auditQuery.error ?? checklistQuery.error, "audit")}
					onRetry={() => {
						void auditQuery.refetch();
						void checklistQuery.refetch();
					}}
				/>
			</PageSectionLayout>
		);
	}
	if (!permissions.canSubmitReview) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				{back}
				<PageNoAccess />
			</PageSectionLayout>
		);
	}

	const needsClarification =
		!audit.reviewSubmitted &&
		permissions.canRaiseClarification &&
		clarifications.length > 0;
	const unscored = items.filter(
		(item) => item.isScored && item.review?.score == null,
	);
	const countOf = (decision: ReviewerItemDecision) =>
		items.filter((item) => item.review?.decision === decision).length;
	const message =
		question ??
		clarifications
			.filter((item) => item.review?.remarks)
			.map((item) => `${item.sequence}. ${item.review?.remarks}`)
			.join("\n");

	// Errors are thrown back to the dialog, which stays open with the text kept.
	const handleSendClarification = async (): Promise<void> => {
		await raiseClarification.mutateAsync({
			auditId: audit.id,
			version: audit.version,
			itemIds: clarifications.map((item) => item.id),
			remarks: message.trim(),
		});
		navigate(DEALER_AUDIT_ROUTES.reviewQueue);
	};

	// One tap: submit the review, build the report and send it. If a later step
	// fails, the page shows the report buttons so it can be finished from there.
	const handleSendForApproval = async (): Promise<void> => {
		await submitReview.mutateAsync({ auditId: audit.id, version: audit.version });
		await generateReport.mutateAsync(audit.id);
		await sendForApproval.mutateAsync(audit.id);
		navigate(DEALER_AUDIT_ROUTES.reviewQueue);
	};

	return (
		<PageSectionLayout className="audit-page audit-page-narrow">
			{back}
			<PageHeader
				headerText={text.title}
				subtitleText={`${audit.dealerName} · ${text.subtitle}`}
			/>

			<div className="audit-stack">
				<MetricGrid columns={2} aria-label={text.title}>
					<MetricCard label="Accepted" value={String(countOf("ACCEPTED"))} tone="success" />
					<MetricCard
						label="Not accepted"
						value={String(countOf("CLARIFICATION_REQUIRED"))}
						tone="warning"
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

				{audit.openClarificationCount > 0 && !needsClarification ? (
					<Alert variant="warning" title={text.openClarifications} />
				) : null}

				<ScoreOverview
					sections={sections}
					title={content.status.scores}
					showReviewer
					showFinal
				/>

				<ScoreChangeList items={items} title={text.scoreChanges} />

				{clarifications.length > 0 ? (
					<Card variant="outlined" title={text.clarifications} padding="compact">
						<ul className="list-disc space-y-1 pl-5 text-sm">
							{clarifications.map((item) => (
								<li key={item.id} className="break-words">
									{item.sequence}. {item.title}
								</li>
							))}
						</ul>
					</Card>
				) : null}

				{needsClarification ? (
					<Card variant="outlined" title="Send to the dealer" padding="default">
						<div className="space-y-3">
							<TextareaInput
								label="What should the dealer clarify?"
								rows={4}
								maxLength={AUDIT_EXECUTION_RULES.text.clarificationMaxLength}
								value={message}
								onChange={(event) => setQuestion(event.target.value)}
							/>
							{unscored.length > 0 ? (
								<AuditSubmissionSummary
									result={{
										valid: false,
										incompleteCount: unscored.length,
										issues: unscored.map((item) => ({
											itemId: item.id,
											sequence: item.sequence,
											title: item.title,
											messages: ["Add your score."],
										})),
									}}
									heading="Score every item before sending"
									onJumpToItem={(itemId) =>
										navigate(DEALER_AUDIT_ROUTES.execution.item(audit.id, itemId))
									}
								/>
							) : null}
							<p className="text-xs text-fg-secondary">
								The dealer has 7 days to reply. Only one clarification round is
								allowed.
							</p>
							<Button
								type="button"
								text={`Raise clarification (${clarifications.length})`}
								Icon={MessageSquareWarning}
								appearance="standard"
								variant="brand"
								size="xl"
								fullWidth
								disabled={unscored.length > 0 || !message.trim()}
								onClick={() => setConfirming("clarification")}
							/>
						</div>
					</Card>
				) : audit.reviewSubmitted ? (
					<div className="flex flex-wrap gap-2">
						<ReportApprovalButtons
							audit={audit}
							onSent={() => navigate(DEALER_AUDIT_ROUTES.reviewQueue)}
						/>
						<Button
							type="button"
							text="View report"
							appearance="standard"
							variant="outline"
							onClick={() =>
								navigate(DEALER_AUDIT_ROUTES.audits.report(audit.id))
							}
						/>
					</div>
				) : (
					<Button
						type="button"
						text="Send for approval"
						Icon={Send}
						appearance="standard"
						variant="brand"
						size="xl"
						fullWidth
						disabled={!validation.valid || audit.openClarificationCount > 0}
						onClick={() => setConfirming("approval")}
					/>
				)}
			</div>

			<ConfirmActionDialog
				open={confirming === "approval"}
				title="Send for approval?"
				description="The report is generated and sent to the approver. You cannot change scores while it is with them."
				confirmText="Send for approval"
				onClose={() => setConfirming(null)}
				onConfirm={handleSendForApproval}
			/>
			<ConfirmActionDialog
				open={confirming === "clarification"}
				title="Send back to the dealer?"
				description={`${clarifications.length} item(s) will be reopened for the dealer. You can send only one clarification.`}
				confirmText="Raise clarification"
				onClose={() => setConfirming(null)}
				onConfirm={handleSendClarification}
			/>
		</PageSectionLayout>
	);
}
