// modules/audit/dealerAudit/pages/DealerAuditDetailPage.tsx
//
// One audit: summary, progress, reminders, workflow actions and (for staff)
// the audit trail. What each role sees is decided by the audit-scoped
// permissions, never by role names. Users who set up audits (admin) get the
// single-screen monitoring view, AdminAuditView. The audited dealer has no
// details page: they go straight to their checklist.

import { useMemo } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Card from "../../../../components/common/Card";
import { AuditLogSection } from "../../../../components/ui/audit";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import type { PageNavigationProps } from "../../../../components/ui/PageNavigation/pageNavigation.types";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { dealerAuditContent as content } from "../content/dealer-audit.content.ts";
import {
	formatAuditDate,
	formatAuditDateTime,
} from "../../shared/execution/audit-execution.format.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import {
	DEALER_AUDIT_ACTION_MESSAGES,
	isReportAvailableStatus,
} from "../utils/dealer-audit.status.ts";
import {
	calculateFinalTotals,
	calculateSelfTotals,
	flattenChecklistItems,
	getChecklistProgress,
	getReviewProgress,
} from "../../shared/execution/audit-execution.utils.ts";
import {
	PageError,
	PageLoading,
	PageNoAccess,
} from "../components/AuditPageStates";
import AdminAuditView from "../components/AdminAuditView";
import { AuditDueLabel } from "../components/AuditStatusBadge";
import AuditProgressSummary from "../../shared/execution/components/AuditProgressSummary";
import AuditReminderBanner from "../../shared/execution/components/AuditReminderBanner";
import AuditStatusBadge from "../components/AuditStatusBadge";
import AuditWorkflowActions from "../components/AuditWorkflowActions";
import { useAuditReminders } from "../hooks/useDealerAudits";
import {
	useAuditPermissions,
	useDealerAuditSession,
} from "../hooks/useDealerAuditAccess";
import {
	useDealerAudit,
	useDealerAuditChecklist,
} from "../hooks/useDealerAudits";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import Button from "../../../../components/common/Button";

const text = content.ui.detail;

function DetailRow({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<div className="min-w-0">
			<dt className="text-xs font-medium text-fg-secondary">{label}</dt>
			<dd className="break-words text-sm font-medium text-fg">{children}</dd>
		</div>
	);
}

export default function DealerAuditDetailPage() {
	const { auditId } = useParams();
	const navigate = useNavigate();
	const { role } = useDealerAuditSession();

	const auditQuery = useDealerAudit(auditId);
	const checklistQuery = useDealerAuditChecklist(auditId);
	const audit = auditQuery.data;
	const permissions = useAuditPermissions(audit);
	const reminders = useAuditReminders(
		audit,
		role === "DEALER" ? "DEALER" : "INTERNAL",
	);

	const items = useMemo(
		() =>
			checklistQuery.data
				? flattenChecklistItems(checklistQuery.data.sections)
				: undefined,
		[checklistQuery.data],
	);

	const selfProgress = useMemo(
		() => (items ? getChecklistProgress(items) : null),
		[items],
	);
	const reviewProgress = useMemo(
		() => (items ? getReviewProgress(items) : null),
		[items],
	);
	const selfTotals = useMemo(
		() => (items ? calculateSelfTotals(items) : null),
		[items],
	);
	const finalTotals = useMemo(
		() => (items ? calculateFinalTotals(items) : null),
		[items],
	);

	// Dealers and reviewers arrive from their own list (or a notification).
	const listCrumb =
		role === "DEALER"
			? { label: text.crumbMyAudits, href: DEALER_AUDIT_ROUTES.myAudits }
			: role === "REVIEWER" || role === "REVIEWER_MANAGER"
				? {
						label: text.crumbReviewQueue,
						href: DEALER_AUDIT_ROUTES.reviewQueue,
					}
				: { label: text.crumbAudits, href: DEALER_AUDIT_ROUTES.audits.list };

	const navigation: PageNavigationProps = {
		variant: "breadcrumbs",
		ariaLabel: text.breadcrumbLabel,
		breadcrumbs: [
			{ label: text.crumbHome, href: "/" },
			listCrumb,
			{ label: audit?.auditNumber ?? text.summaryTitle },
		],
		separator: "›",
	};
	// Loading, error and no-access states have no page header.
	const breadcrumbs = <PageNavigation {...navigation} />;

	if (auditQuery.isLoading) {
		return (
			<PageSectionLayout className="audit-page">
				{breadcrumbs}
				<PageLoading label={text.loading} />
			</PageSectionLayout>
		);
	}

	if (auditQuery.isError || !audit) {
		return (
			<PageSectionLayout className="audit-page">
				{breadcrumbs}
				<PageError
					title={text.errorTitle}
					retryLabel={text.retry}
					message={getAuditActionErrorMessage(auditQuery.error, "audit")}
					onRetry={() => void auditQuery.refetch()}
				/>
			</PageSectionLayout>
		);
	}

	if (!permissions.canView) {
		return (
			<PageSectionLayout className="audit-page">
				{breadcrumbs}
				<PageNoAccess
					variant="warning"
					title={text.deniedTitle}
					description={text.deniedDescription}
				/>
			</PageSectionLayout>
		);
	}

	// One screen for "view" and "report": a finished audit opens its report
	// straight away, for every role (dealers never see submit options).
	if (isReportAvailableStatus(audit.status) && permissions.canDownloadReport) {
		return <Navigate to={DEALER_AUDIT_ROUTES.audits.report(audit.id)} replace />;
	}

	// Reviewers go straight to the parameters: the checklist page starts the
	// review itself, so there is no separate screen with a "Start review" button.
	if (
		permissions.canReview &&
		!audit.reviewSubmitted &&
		(audit.status === "SUBMITTED" ||
			audit.status === "RESUBMITTED" ||
			audit.status === "UNDER_REVIEW")
	) {
		return (
			<Navigate to={DEALER_AUDIT_ROUTES.execution.checklist(audit.id)} replace />
		);
	}

	if (permissions.canViewMyAudits) {
		// Something to fill in: the checklist. Otherwise: where the audit stands.
		return (
			<Navigate
				to={
					permissions.canEditSelfAssessment
						? DEALER_AUDIT_ROUTES.execution.checklist(audit.id)
						: DEALER_AUDIT_ROUTES.audits.status(audit.id)
				}
				replace
			/>
		);
	}

	const checklistError = checklistQuery.isError ? (
		<Alert
			variant="error"
			title={text.checklistErrorTitle}
			description={getAuditActionErrorMessage(
				checklistQuery.error,
				"checklist",
			)}
			primaryAction={{
				label: text.retry,
				onClick: () => void checklistQuery.refetch(),
			}}
		/>
	) : null;

	if (permissions.canCreateAudit) {
		return (
			<PageSectionLayout className="audit-page">
				<AdminAuditView
					// Search, filter and open rows reset when moving to another audit.
					key={audit.id}
					audit={audit}
					permissions={permissions}
					sections={checklistQuery.data?.sections}
					isChecklistLoading={checklistQuery.isLoading}
					reminders={reminders}
					navigation={navigation}
					checklistError={checklistError}
					onNavigate={(path) => navigate(path)}
				/>
			</PageSectionLayout>
		);
	}

	const showFinalScore =
		permissions.canViewReviewerAssessment ||
		isReportAvailableStatus(audit.status);
	const progress =
		permissions.canReview && reviewProgress ? reviewProgress : selfProgress;
	const progressLabel = permissions.canReview
		? text.reviewProgress
		: text.selfProgress;

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				navigation={navigation}
				headerText={audit.dealerName}
				status={<AuditStatusBadge status={audit.status} />}
				subtitleText={formatPeriodLabel(audit.period)}
			/>

			<div className="audit-stack">
				<AuditReminderBanner reminders={reminders} />

				{audit.finalScoreSource === "SELF_AUTO" ? (
					<Alert
						type="banner"
						variant="info"
						title={text.autoFinalizedTitle}
						description={text.autoFinalizedDescription}
					/>
				) : null}

				{checklistError}

				<Card variant="outlined" title={text.actionsTitle} padding="compact">
					<AuditWorkflowActions
						audit={audit}
						items={items}
						permissions={permissions}
						onOpenChecklist={() =>
							navigate(DEALER_AUDIT_ROUTES.execution.checklist(audit.id))
						}
						onOpenReport={() =>
							navigate(DEALER_AUDIT_ROUTES.audits.report(audit.id))
						}
						onJumpToItem={(itemId) =>
							navigate(DEALER_AUDIT_ROUTES.execution.item(audit.id, itemId))
						}
						onReAuditCreated={(newAuditId) =>
							navigate(DEALER_AUDIT_ROUTES.audits.detail(newAuditId))
						}
					/>
				</Card>

				<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
					<Card variant="outlined" title={text.summaryTitle} padding="compact">
						<dl className="grid grid-cols-2 gap-3">
							{permissions.canViewDealerInfo ? (
								<>
									<DetailRow label={text.dealer}>
										{audit.dealerName}
										{audit.dealerCode ? ` (${audit.dealerCode})` : ""}
									</DetailRow>
									<DetailRow label={text.location}>
										{audit.location || "—"}
									</DetailRow>
								</>
							) : null}
							<DetailRow label={text.template}>
								{audit.templateName} · v{audit.templateVersion}
							</DetailRow>
							<DetailRow label={text.period}>
								{formatPeriodLabel(audit.period)}
							</DetailRow>
							<DetailRow label={text.due}>
								<AuditDueLabel status={audit.status} dueAt={audit.dueAt} />
							</DetailRow>
							{permissions.canViewWorkflow ? (
								<DetailRow label={text.reviewer}>
									{audit.assignedReviewer?.name ?? "—"}
								</DetailRow>
							) : null}
							<DetailRow label={text.submittedAt}>
								{formatAuditDateTime(audit.submittedAt)}
							</DetailRow>
							<DetailRow label={text.closedAt}>
								{formatAuditDate(audit.closedAt)}
							</DetailRow>
						</dl>
					</Card>

					<Card variant="outlined" title={text.progressTitle} padding="compact">
						{progress ? (
							<AuditProgressSummary
								label={progressLabel}
								progress={progress}
								selfTotals={selfTotals}
								finalTotals={showFinalScore ? finalTotals : null}
							/>
						) : checklistQuery.isLoading ? (
							<p className="text-sm text-fg-secondary" role="status">
								{text.loadingChecklist}
							</p>
						) : null}
					</Card>
				</div>

				{permissions.canViewHistory ? (
					<Card variant="outlined" title={text.historyTitle} padding="compact">
						<AuditLogSection
							subjectType="DEALER_AUDIT_INSTANCE"
							subjectId={audit.id}
							entityName="dealer audit"
							actionMessages={DEALER_AUDIT_ACTION_MESSAGES}
							refreshKey={audit.status}
						/>
					</Card>
				) : null}

				{items ? (
					<div>
						<Button
							type="button"
							text={text.viewChecklist}
							appearance="standard"
							variant="outline"
							onClick={() =>
								navigate(DEALER_AUDIT_ROUTES.execution.checklist(audit.id))
							}
						/>
					</div>
				) : null}
			</div>
		</PageSectionLayout>
	);
}
