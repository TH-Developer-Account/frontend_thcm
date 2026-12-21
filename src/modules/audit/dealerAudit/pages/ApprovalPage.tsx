// modules/audit/dealerAudit/pages/ApprovalPage.tsx
//
// Approver sign-off: where the audit is, the figures the decision rests on,
// and one decision card (approve or reject). Remarks are required to reject;
// rejecting is irreversible, so both choices are confirmed.

import { Check } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import Radio from "../../../../components/forms/Radio";
import TextareaInput from "../../../../components/forms/TextareaInput";
import { AuditLogSection } from "../../../../components/ui/audit";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import { PageHeader } from "../../../../components/ui/PageHeader";
import type { PageNavigationProps } from "../../../../components/ui/PageNavigation/pageNavigation.types";
import { StepProgress } from "../../../../components/ui/StepProgress";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { AUDIT_EXECUTION_RULES } from "../../shared/execution/audit-execution.config.ts";
import {
	calculateFinalTotals,
	flattenChecklistItems,
	getReviewProgress,
} from "../../shared/execution/audit-execution.utils.ts";
import AuditReminderBanner from "../../shared/execution/components/AuditReminderBanner";
import { ConfirmActionDialog } from "../components/AuditWorkflowDialogs";
import {
	PageError,
	PageLoading,
	PageNoAccess,
} from "../components/AuditPageStates";
import {
	DeficiencyList,
	ScoreChangeList,
	ScoreOverview,
} from "../components/AuditReviewSections";
import {
	dealerCycleContent as content,
	formatCycleMessage,
} from "../content/dealer-cycle.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { useAuditPermissions } from "../hooks/useDealerAuditAccess";
import {
	useApproveAudit,
	useRejectAudit,
} from "../hooks/useDealerAuditMutations";
import {
	useAuditReminders,
	useDealerAudit,
	useDealerAuditChecklist,
} from "../hooks/useDealerAudits";
import { getDeficiencies } from "../utils/dealer-cycle.logic.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import { DEALER_AUDIT_ACTION_MESSAGES } from "../utils/dealer-audit.status.ts";

const text = content.reviewScreens;
const MIN_REASON = AUDIT_EXECUTION_RULES.text.reasonMinLength;

type Decision = "APPROVE" | "REJECT";

export default function ApprovalPage() {
	const { auditId } = useParams();
	const navigate = useNavigate();
	const auditQuery = useDealerAudit(auditId);
	const checklistQuery = useDealerAuditChecklist(auditId);
	const audit = auditQuery.data;
	const permissions = useAuditPermissions(audit);
	const reminders = useAuditReminders(audit, "INTERNAL").filter((reminder) =>
		reminder.id.startsWith("period-"),
	);

	const approve = useApproveAudit();
	const reject = useRejectAudit();

	const [decision, setDecision] = useState<Decision>("APPROVE");
	const [remarks, setRemarks] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [isConfirming, setIsConfirming] = useState(false);

	const sections = checklistQuery.data?.sections;
	const items = useMemo(
		() => (sections ? flattenChecklistItems(sections) : []),
		[sections],
	);

	const goBackToQueue = (): void => {
		void navigate(DEALER_AUDIT_ROUTES.approvals);
	};
	const navigation: PageNavigationProps = {
		variant: "breadcrumbs",
		ariaLabel: "Approval navigation",
		breadcrumbs: [
			{ label: "Home Screen", href: "/" },
			{ label: "Approvals", href: DEALER_AUDIT_ROUTES.approvals },
			{ label: text.approveTitle },
		],
		separator: "›",
	};
	const header = (
		<PageHeader
			headerText={text.approveTitle}
			subtitleText={
				audit
					? `${[audit.dealerName, audit.location].filter(Boolean).join(", ")} · ${formatPeriodLabel(audit.period)}`
					: undefined
			}
			navigation={navigation}
		/>
	);

	if (auditQuery.isLoading || checklistQuery.isLoading) {
		return (
			<PageSectionLayout className="audit-page">
				<PageLoading />
			</PageSectionLayout>
		);
	}
	if (auditQuery.isError || checklistQuery.isError || !audit || !sections) {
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
	// Our own decision moves the audit on; don't flash "no access" before leaving.
	if (!permissions.canApprove && !approve.isSuccess && !reject.isSuccess) {
		return (
			<PageSectionLayout className="audit-page">
				{header}
				<PageNoAccess />
			</PageSectionLayout>
		);
	}

	const isReject = decision === "REJECT";
	const progress = getReviewProgress(items);
	const totals = calculateFinalTotals(items);

	const requestConfirm = (): void => {
		if (isReject && remarks.trim().length < MIN_REASON) {
			setError(formatCycleMessage(text.remarksRequired, { min: MIN_REASON }));
			return;
		}
		setError(null);
		setIsConfirming(true);
	};

	// A failure keeps the dialog open and the typed remarks.
	const submit = async (): Promise<void> => {
		const common = { auditId: audit.id, version: audit.version };
		if (isReject) {
			await reject.mutateAsync({ ...common, reason: remarks.trim() });
		} else {
			await approve.mutateAsync({ ...common, remarks: remarks.trim() });
		}
		goBackToQueue();
	};

	const actions = (
		<div className="flex w-full justify-between gap-2">
			<Button
				type="button"
				text={text.cancel}
				appearance="standard"
				variant="outline"
				onClick={goBackToQueue}
			/>
			<Button
				type="button"
				text={text.confirm}
				Icon={Check}
				appearance="standard"
				variant={isReject ? "danger" : "brand"}
				onClick={requestConfirm}
			/>
		</div>
	);

	return (
		<PageSectionLayout className="audit-page">
			{header}

			<div className="audit-stack audit-stack-pad-footer sm:pb-0">
				<Card variant="outlined" padding="compact">
					<StepProgress
						ariaLabel={text.approveTitle}
						currentStep={2}
						steps={[
							{ id: 1, label: text.steps.submitted },
							{ id: 2, label: text.steps.approval },
							{ id: 3, label: text.steps.report },
						]}
					/>
				</Card>

				<AuditReminderBanner reminders={reminders} />

				<div className="audit-review-columns is-aside">
					<div className="audit-review-column">
						<MetricGrid aria-label={text.approveTitle}>
							<MetricCard
								label={text.itemsReviewed}
								value={`${progress.completed} / ${progress.total}`}
							/>
							<MetricCard
								label={text.deficient}
								value={String(getDeficiencies(items).length)}
								tone="warning"
							/>
							<MetricCard
								label={text.openClarifications}
								value={String(audit.openClarificationCount)}
							/>
							<MetricCard
								label={text.finalPreview}
								value={`${totals.obtained} / ${totals.max}`}
								tone="brand"
							/>
						</MetricGrid>

						<ScoreOverview
							sections={sections}
							title={text.sectionScores}
							showReviewer
							showFinal
						/>
						<DeficiencyList items={items} showReviewerNote showEvidence />
						<ScoreChangeList items={items} />
					</div>

					<div className="audit-review-column">
						<Card variant="outlined" title={text.yourDecision}>
							<div className="space-y-3">
								<Radio
									name="approvalDecision"
									selectedValue={decision}
									options={[
										{ value: "APPROVE", label: text.approveOption },
										...(permissions.canReject
											? [{ value: "REJECT", label: text.rejectOption }]
											: []),
									]}
									onChange={(value) => {
										setDecision(value as Decision);
										setError(null);
									}}
								/>
								<TextareaInput
									label={text.approvalRemarks}
									placeholder={text.approvalPlaceholder}
									rows={3}
									maxLength={AUDIT_EXECUTION_RULES.text.reasonMaxLength}
									value={remarks}
									error={error ?? undefined}
									onChange={(event) => {
										setRemarks(event.target.value);
										setError(null);
									}}
								/>
								<div className="hidden sm:block">{actions}</div>
							</div>
						</Card>

						{permissions.canViewHistory ? (
							<Card
								variant="outlined"
								title={content.reports.auditTrail}
								padding="compact"
							>
								<AuditLogSection
									subjectType="DEALER_AUDIT_INSTANCE"
									subjectId={audit.id}
									entityName="dealer audit"
									actionMessages={DEALER_AUDIT_ACTION_MESSAGES}
									refreshKey={audit.status}
								/>
							</Card>
						) : null}
					</div>
				</div>
			</div>

			<div className="audit-sticky-footer sm:hidden">
				<div className="audit-sticky-footer-inner">{actions}</div>
			</div>

			<ConfirmActionDialog
				open={isConfirming}
				title={`${isReject ? text.rejectOption : text.approveOption}?`}
				description={isReject ? text.rejectConfirm : text.approveConfirm}
				confirmText={text.confirm}
				variant={isReject ? "danger" : "brand"}
				onClose={() => setIsConfirming(false)}
				onConfirm={submit}
			/>
		</PageSectionLayout>
	);
}
