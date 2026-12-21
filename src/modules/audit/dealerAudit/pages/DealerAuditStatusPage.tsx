// modules/audit/dealerAudit/pages/DealerAuditStatusPage.tsx
//
// "Where is my audit?" — a timeline (vertical on phones, horizontal on wider
// screens). While someone is working on it, a note says what happens next.
// Once the report exists: section scores, the final score out of 5 and the
// report download (header on wide screens, pinned to the bottom on phones).
// Dealers never receive reviewer scores or workflow history from the server,
// so those dates and that column only show for people who have them.

import { Download } from "lucide-react";
import { Navigate, useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { PageHeader } from "../../../../components/ui/PageHeader";
import {
	StepProgress,
	type StepProgressStep,
	type StepStatus,
} from "../../../../components/ui/StepProgress";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import type { PageNavigationProps } from "../../../../components/ui/PageNavigation/pageNavigation.types";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { formatAuditDate } from "../../shared/execution/audit-execution.format.ts";
import { ScoreChip } from "../../shared/execution/components/ChecklistItemList";
import { flattenChecklistItems } from "../../shared/execution/audit-execution.utils.ts";
import AuditStatusBadge from "../components/AuditStatusBadge";
import { PageError, PageLoading } from "../components/AuditPageStates";
import { ScoreRing } from "../components/AuditReviewSections";
import {
	dealerCycleContent as content,
	formatCycleMessage as format,
} from "../content/dealer-cycle.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import { isReportAvailableStatus } from "../utils/dealer-audit.status.ts";
import type {
	DealerAudit,
	DealerAuditHistoryAction,
	DealerAuditHistoryEntry,
	DealerAuditReportSection,
	DealerAuditStatus,
} from "../types/dealer-audit.types.ts";
import {
	useAuditPermissions,
	useDealerAuditSession,
} from "../hooks/useDealerAuditAccess";
import {
	useDealerAudit,
	useDealerAuditChecklist,
	useDealerAuditHistory,
	useDealerAuditReport,
} from "../hooks/useDealerAudits";

const text = content.status;

/** Scores are shown on a 5-point scale. */
const SCALE = 5;
const toScale = (
	value: number | null | undefined,
	max: number,
): number | null =>
	value === null || value === undefined || max <= 0
		? null
		: Math.round((value / max) * SCALE * 10) / 10;

/** Index of the timeline step the audit has reached; -1 = not submitted. */
const reachedStep = (status: DealerAuditStatus): number => {
	if (isReportAvailableStatus(status)) return 3;
	switch (status) {
		case "PENDING_APPROVAL":
		case "REJECTED":
			return 2;
		case "UNDER_REVIEW":
		case "CLARIFICATION_REQUIRED":
		case "RECTIFICATION_IN_PROGRESS":
			return 1;
		case "SUBMITTED":
		case "RESUBMITTED":
			return 0;
		default:
			return -1;
	}
};

const shortDate = (iso: string | null | undefined): string =>
	iso
		? new Date(iso).toLocaleDateString("en-IN", {
				day: "2-digit",
				month: "short",
			})
		: "";

// ── Progress ──────────────────────────────────────────────────────────

function AuditProgress({
	audit,
	history,
}: {
	audit: DealerAudit;
	history: readonly DealerAuditHistoryEntry[];
}) {
	const reached = reachedStep(audit.status);
	const happenedAt = (action: DealerAuditHistoryAction) =>
		history
			.filter((entry) => entry.action === action)
			.map((entry) => entry.occurredAt)
			.sort()
			.at(-1);
	const reviewer = reached >= 1 ? audit.assignedReviewer?.name : undefined;

	const steps = [
		{ label: text.submitted, meta: [shortDate(audit.submittedAt)] },
		{
			label: text.underReview,
			meta: [shortDate(happenedAt("REVIEW_STARTED")), reviewer],
		},
		{
			label: text.pendingApproval,
			meta: [shortDate(happenedAt("REVIEW_SUBMITTED"))],
		},
		{
			label: text.approved,
			meta: [shortDate(happenedAt("APPROVED") ?? audit.closedAt)],
		},
	];

	// "Submitted" and "Approved" are finished the moment they are reached; the
	// two middle steps stay "current" while someone is still working on them.
	const progressSteps: StepProgressStep[] = steps.map((step, index) => {
		const finished =
			index < reached ||
			(index === reached && (index === 0 || index === steps.length - 1));
		const status: StepStatus = finished
			? "complete"
			: index === reached
				? "current"
				: "upcoming";
		return { id: index + 1, label: step.label, status };
	});

	// What happened and when, for the steps that have been reached.
	const details = steps
		.map((step) => ({
			label: step.label,
			value: step.meta.filter(Boolean).join(" · "),
		}))
		.filter((step, index) => index <= reached && step.value);

	return (
		<div className="flex flex-col gap-4">
			<StepProgress
				steps={progressSteps}
				currentStep={Math.max(reached, 0) + 1}
				ariaLabel={text.stepsAria}
			/>
			{details.length > 0 ? (
				<dl className="grid gap-x-6 gap-y-2 border-t border-line pt-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
					{details.map((step) => (
						<div key={step.label} className="min-w-0">
							<dt className="text-xs text-fg-secondary">{step.label}</dt>
							<dd className="break-words font-medium text-fg">{step.value}</dd>
						</div>
					))}
				</dl>
			) : null}
		</div>
	);
}

// ── Section scores ────────────────────────────────────────────────────

function SectionScores({
	sections,
}: {
	sections: readonly DealerAuditReportSection[];
}) {
	const hasDealer = sections.some((section) => section.dealerScore != null);
	const hasReviewer = sections.some((section) => section.reviewerScore != null);
	const columns = [
		...(hasDealer ? [{ key: "dealerScore" as const, label: text.dealer }] : []),
		...(hasReviewer
			? [{ key: "reviewerScore" as const, label: text.reviewer }]
			: []),
		{ key: "score" as const, label: text.final },
	];

	return (
		<Card variant="outlined" title={text.sectionScores} padding="compact">
			<table className="audit-score-table">
				<thead>
					<tr>
						<th scope="col">{text.section}</th>
						{columns.map((column) => (
							<th key={column.key} scope="col">
								{column.label}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{sections.map((section) => (
						<tr key={section.sectionId}>
							<th scope="row">{section.name}</th>
							{columns.map((column) => (
								<td key={column.key}>
									<ScoreChip
										score={toScale(section[column.key], section.maxScore)}
										min={0}
										max={SCALE}
									/>
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</Card>
	);
}

// ── Page ──────────────────────────────────────────────────────────────

export default function DealerAuditStatusPage() {
	const { auditId } = useParams();
	const navigate = useNavigate();
	const auditQuery = useDealerAudit(auditId);
	const audit = auditQuery.data;
	const permissions = useAuditPermissions(audit);
	const { role } = useDealerAuditSession();
	const isDealer = role === "DEALER";

	const hasReport = audit ? isReportAvailableStatus(audit.status) : false;
	const reportQuery = useDealerAuditReport(
		auditId,
		hasReport && permissions.canDownloadReport,
	);
	const historyQuery = useDealerAuditHistory(
		auditId,
		permissions.canViewHistory,
	);
	// Reviewer remarks exist only in the checklist sent to internal users.
	const checklistQuery = useDealerAuditChecklist(auditId);

	const listCrumb = isDealer
		? { label: "My audits", href: DEALER_AUDIT_ROUTES.myAudits }
		: role === "REVIEWER" || role === "REVIEWER_MANAGER"
			? { label: "Review queue", href: DEALER_AUDIT_ROUTES.reviewQueue }
			: { label: "Audits", href: DEALER_AUDIT_ROUTES.audits.list };
	const navigation: PageNavigationProps = {
		variant: "breadcrumbs",
		ariaLabel: "Audit status navigation",
		breadcrumbs: [
			{ label: "Home Screen", href: "/" },
			listCrumb,
			{ label: text.title },
		],
		separator: "›",
	};

	if (auditQuery.isLoading) {
		return (
			<PageSectionLayout className="audit-page">
				<PageLoading />
			</PageSectionLayout>
		);
	}
	if (auditQuery.isError || !audit) {
		return (
			<PageSectionLayout className="audit-page">
				<PageNavigation {...navigation} />
				<PageHeader headerText={text.title} />
				<PageError
					message={getAuditActionErrorMessage(auditQuery.error, "audit")}
					onRetry={() => void auditQuery.refetch()}
				/>
			</PageSectionLayout>
		);
	}

	// Finished audits open the report: one screen for view and report.
	if (hasReport && permissions.canDownloadReport) {
		return <Navigate to={DEALER_AUDIT_ROUTES.audits.report(audit.id)} replace />;
	}

	const reached = reachedStep(audit.status);
	const report = reportQuery.data;
	const finalScore = hasReport
		? toScale(audit.finalScore, audit.maxScore)
		: null;

	const remarks =
		permissions.canViewReviewerAssessment && checklistQuery.data
			? flattenChecklistItems(checklistQuery.data.sections).filter((item) =>
					item.review?.remarks.trim(),
				)
			: [];

	const downloadButton = (fullWidth: boolean) =>
		report?.downloadUrl && permissions.canDownloadReport ? (
			<Button
				type="button"
				text={text.download}
				Icon={Download}
				appearance="standard"
				variant="brand"
				size={fullWidth ? "lg" : "md"}
				fullWidth={fullWidth}
				onClick={() =>
					window.open(report.downloadUrl ?? "", "_blank", "noopener,noreferrer")
				}
			/>
		) : null;
	const hasDownload = Boolean(downloadButton(false));

	// What this person can still do from here.
	const canFill = isDealer && permissions.canEditSelfAssessment;
	const canReviewNow =
		!isDealer &&
		(audit.status === "UNDER_REVIEW" ||
			audit.status === "SUBMITTED" ||
			audit.status === "RESUBMITTED") &&
		permissions.canReview;
	const note =
		isDealer && reached >= 0 && reached < 3 && !canFill
			? audit.status === "REJECTED"
				? text.next[audit.status]
				: text.locked
			: !hasReport
				? text.next[audit.status]
				: null;

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				navigation={navigation}
				headerText={text.title}
				subtitleText={`${[audit.dealerName, audit.location].filter(Boolean).join(", ")} · ${formatPeriodLabel(audit.period)}`}
				headerChildren={
					hasDownload ? (
						<div className="hidden justify-end md:flex">
							{downloadButton(false)}
						</div>
					) : undefined
				}
			/>

			<div className={`audit-stack ${hasDownload ? "audit-status-pad" : ""}`}>
				<div className="md:hidden">
					<AuditStatusBadge status={audit.status} />
				</div>

				{reached >= 0 ? (
					<Card variant="outlined" padding="default">
						<AuditProgress audit={audit} history={historyQuery.data ?? []} />
					</Card>
				) : null}

				{note ? <p className="audit-status-note">{note}</p> : null}

				{canFill || canReviewNow ? (
					<div className="flex justify-end">
						<Button
							type="button"
							text={text.openChecklist}
							appearance="standard"
							variant="brand"
							size="lg"
							onClick={() =>
								void navigate(DEALER_AUDIT_ROUTES.execution.checklist(audit.id))
							}
						/>
					</div>
				) : null}

				{hasReport && reportQuery.isError ? (
					<Alert
						variant="error"
						title={getAuditActionErrorMessage(reportQuery.error, "audit")}
						primaryAction={{
							label: content.common.retry,
							onClick: () => void reportQuery.refetch(),
						}}
					/>
				) : null}

				{hasReport || remarks.length > 0 ? (
					<div className={finalScore !== null ? "audit-status-columns" : ""}>
						{finalScore !== null ? (
							<Card
								variant="outlined"
								padding="default"
								className="audit-status-final"
							>
								<div className="audit-status-score">
									<ScoreRing
										score={finalScore}
										max={SCALE}
										caption={format(text.outOf, { max: SCALE })}
									/>
									<div>
										<p className="text-sm font-semibold text-fg">
											{text.finalScore}
										</p>
										<p className="text-sm text-fg-secondary">
											{text.rating}: {text.ratingPending}
										</p>
										{audit.closedAt ? (
											<p className="text-xs text-fg-secondary">
												{format(text.approvedOn, {
													date: formatAuditDate(audit.closedAt),
												})}
											</p>
										) : null}
									</div>
								</div>
							</Card>
						) : null}

						<div className="audit-stack min-w-0">
							{report && report.sections.length > 0 ? (
								<SectionScores sections={report.sections} />
							) : null}
							{remarks.length > 0 ? (
								<Card
									variant="outlined"
									title={text.reviewerRemarks}
									padding="compact"
								>
									<ul className="space-y-2 text-sm text-fg">
										{remarks.map((item) => (
											<li key={item.id} className="break-words">
												<span className="font-semibold">
													{item.sequence}. {item.title}:{" "}
												</span>
												<span className="whitespace-pre-wrap text-fg-secondary">
													{item.review?.remarks}
												</span>
											</li>
										))}
									</ul>
								</Card>
							) : null}
						</div>
					</div>
				) : null}
			</div>

			{hasDownload ? (
				<div className="audit-sticky-footer md:hidden">
					<div className="audit-sticky-footer-inner">
						{downloadButton(true)}
					</div>
				</div>
			) : null}
		</PageSectionLayout>
	);
}
