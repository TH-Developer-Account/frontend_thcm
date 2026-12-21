// modules/audit/dealerAudit/pages/DealerAuditReportPage.tsx
//
// Final scorecard. Available once a final score exists (approved, improvement
// required or closed).
//
// Everyone with report access sees: final score, section scores, items that
// need improvement and the photo evidence (each photo opens Google Maps and
// copies its coordinates).
// Reviewers / approvers / admins also see: reviewer scores and notes, the
// audit trail, and can email the report again.
// Dealers never see reviewer notes, the audit trail or comments.

import { Download, Mail, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { AuditLogSection } from "../../../../components/ui/audit";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import type { PageNavigationProps } from "../../../../components/ui/PageNavigation/pageNavigation.types";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import {
	dealerAuditContent as content,
	formatDealerAuditMessage as format,
} from "../content/dealer-audit.content.ts";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import {
	formatAuditDateTime,
	formatPercent,
} from "../../shared/execution/audit-execution.format.ts";
import { flattenChecklistItems } from "../../shared/execution/audit-execution.utils.ts";
import {
	PageError,
	PageLoading,
	PageNoAccess,
} from "../components/AuditPageStates";
import AuditStatusBadge from "../components/AuditStatusBadge";
import { DeficiencyList, ScoreRing } from "../components/AuditReviewSections";
import { ResendReportDialog } from "../components/AuditWorkflowDialogs";
import { dealerCycleContent as cycleContent } from "../content/dealer-cycle.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import type { DealerAuditGrade } from "../types/dealer-audit.types.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import {
	DEALER_AUDIT_ACTION_MESSAGES,
	isReportAvailableStatus,
} from "../utils/dealer-audit.status.ts";
import {
	useAuditPermissions,
	useDealerAuditSession,
} from "../hooks/useDealerAuditAccess";
import {
	useDealerAudit,
	useDealerAuditChecklist,
	useDealerAuditReport,
} from "../hooks/useDealerAudits";

const text = content.ui.report;

const GRADE_STYLE: Record<DealerAuditGrade, string> = {
	GOOD: "bg-positive-bg text-positive-text",
	AVERAGE: "bg-caution-bg text-caution-text",
	POOR: "bg-danger-bg text-danger-text",
};

const toPercent = (score: number, max: number): number =>
	max > 0 ? Math.round((score / max) * 1000) / 10 : 0;

export default function DealerAuditReportPage() {
	const { auditId } = useParams();
	const auditQuery = useDealerAudit(auditId);
	const permissions = useAuditPermissions(auditQuery.data);
	const reportQuery = useDealerAuditReport(
		auditId,
		permissions.canDownloadReport,
	);
	const checklistQuery = useDealerAuditChecklist(auditId);
	const { role } = useDealerAuditSession();
	const [isResendOpen, setIsResendOpen] = useState(false);
	const report = reportQuery.data;

	const items = useMemo(
		() =>
			checklistQuery.data
				? flattenChecklistItems(checklistQuery.data.sections)
				: [],
		[checklistQuery.data],
	);

	// The audit page now opens this report, so the trail goes straight back
	// to the list the person came from instead of looping through it.
	const listCrumb =
		role === "DEALER"
			? { label: "My audits", href: DEALER_AUDIT_ROUTES.myAudits }
			: role === "REVIEWER" || role === "REVIEWER_MANAGER"
				? { label: "Review queue", href: DEALER_AUDIT_ROUTES.reviewQueue }
				: role === "APPROVER"
					? { label: "Approvals", href: DEALER_AUDIT_ROUTES.approvals }
					: { label: "Audit reports", href: DEALER_AUDIT_ROUTES.reports.root };
	const navigation: PageNavigationProps = {
		variant: "breadcrumbs",
		ariaLabel: "Audit report navigation",
		breadcrumbs: [
			{ label: "Home Screen", href: "/" },
			{ label: "Dashboard", href: DEALER_AUDIT_ROUTES.dashboard },
			listCrumb,
			{ label: text.title },
		],
		separator: "›",
	};
	const back = <PageNavigation {...navigation} />;

	if (
		auditQuery.isLoading ||
		(permissions.canDownloadReport && reportQuery.isLoading)
	) {
		return (
			<PageSectionLayout className="audit-page">
				<PageLoading label={text.loading} />
			</PageSectionLayout>
		);
	}

	if (auditQuery.isError || reportQuery.isError) {
		return (
			<PageSectionLayout className="audit-page">
				{back}
				<PageError
					title={text.errorTitle}
					retryLabel={text.retry}
					message={getAuditActionErrorMessage(
						auditQuery.error ?? reportQuery.error,
						"report",
					)}
					onRetry={() => {
						void auditQuery.refetch();
						void reportQuery.refetch();
					}}
				/>
			</PageSectionLayout>
		);
	}

	if (!permissions.canDownloadReport || !report) {
		return (
			<PageSectionLayout className="audit-page">
				{back}
				<PageNoAccess
					title={text.unavailableTitle}
					description={text.unavailableDescription}
				/>
			</PageSectionLayout>
		);
	}

	const finalScore = report.finalScore ?? report.selfScore ?? 0;
	const finalPercent = toPercent(finalScore, report.maxScore);
	const canSeeReviewerDetail = permissions.canViewReviewerAssessment;
	const showDealerColumn = report.sections.some(
		(section) => section.dealerScore != null,
	);
	// Dealers never see reviewer scores (the server also withholds them).
	const showReviewerColumn =
		canSeeReviewerDetail &&
		report.sections.some((section) => section.reviewerScore != null);

	return (
		<PageSectionLayout className="audit-page">
			{back}
			<header className="flex flex-wrap items-start gap-3">
				<div className="min-w-0 flex-1">
					<h1 className="break-words text-xl font-semibold text-fg">
						{text.title}
					</h1>
					<p className="text-sm text-fg-secondary">
						{report.dealerName}
						{report.dealerCode ? ` (${report.dealerCode})` : ""} ·{" "}
						{formatPeriodLabel(report.period)}
					</p>
				</div>
				<AuditStatusBadge status={report.status} />
			</header>

			<div className="audit-stack">
				{report.finalScoreSource === "SELF_AUTO" ? (
					<Alert
						type="banner"
						variant="info"
						title={content.ui.detail.autoFinalizedTitle}
						description={content.ui.detail.autoFinalizedDescription}
					/>
				) : null}

				<div className="audit-report-grid">
					<Card
						variant="outlined"
						padding="default"
						className="audit-report-score"
					>
						<div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between md:flex-col md:text-center">
							<div className="flex items-center gap-4 md:flex-col">
								<ScoreRing score={finalScore} max={report.maxScore} />
								<div>
									<p className="text-xs font-medium text-fg-secondary">
										{text.finalScore}
									</p>
									<p className="text-2xl font-bold tabular-nums text-fg">
										{formatPercent(finalPercent)}
									</p>
									{report.grade ? (
										<span
											className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-semibold ${GRADE_STYLE[report.grade]}`}
										>
											Grade: {report.grade}
										</span>
									) : null}
								</div>
							</div>
							{report.selfScore !== null ? (
								<div className="text-center sm:text-right md:text-center">
									<p className="text-xs font-medium text-fg-secondary">
										{text.selfScore}
									</p>
									<p className="text-lg font-semibold tabular-nums text-fg">
										{report.selfScore}/{report.maxScore}
									</p>
								</div>
							) : null}
						</div>
					</Card>

					<Card
						variant="outlined"
						title={text.sections}
						padding="compact"
						className="min-w-0"
					>
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead>
									<tr className="bg-surface-muted text-left text-xs text-fg-label">
										<th scope="col" className="px-3 py-2 font-semibold">
											{text.section}
										</th>
										{showDealerColumn ? (
											<th
												scope="col"
												className="px-2 py-2 text-right font-semibold"
											>
												Dealer
											</th>
										) : null}
										{showReviewerColumn ? (
											<th
												scope="col"
												className="px-2 py-2 text-right font-semibold"
											>
												Reviewer
											</th>
										) : null}
										<th
											scope="col"
											className="px-2 py-2 text-right font-semibold"
										>
											{showDealerColumn ? "Final" : text.score}
										</th>
										<th
											scope="col"
											className="px-3 py-2 text-right font-semibold"
										>
											{text.percent}
										</th>
									</tr>
								</thead>
								<tbody>
									{report.sections.map((section) => (
										<tr
											key={section.sectionId}
											className="border-t border-line"
										>
											<td className="px-3 py-2 break-words text-fg">
												{section.name}
											</td>
											{showDealerColumn ? (
												<td className="px-2 py-2 text-right tabular-nums text-fg-secondary">
													{section.dealerScore ?? "—"}
												</td>
											) : null}
											{showReviewerColumn ? (
												<td className="px-2 py-2 text-right tabular-nums text-fg-secondary">
													{section.reviewerScore ?? "—"}
												</td>
											) : null}
											<td className="px-2 py-2 text-right whitespace-nowrap tabular-nums text-fg">
												{section.score}/{section.maxScore}
											</td>
											<td className="px-3 py-2 text-right font-medium tabular-nums text-fg">
												{formatPercent(
													toPercent(section.score, section.maxScore),
												)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</Card>
				</div>

				{items.length > 0 ? (
					<Card
						variant="outlined"
						title="Score for each parameter"
						padding="compact"
						className="min-w-0"
					>
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead>
									<tr className="bg-surface-muted text-left text-xs text-fg-label">
										<th scope="col" className="px-3 py-2 font-semibold">
											Parameter
										</th>
										{showDealerColumn ? (
											<th
												scope="col"
												className="px-2 py-2 text-right font-semibold"
											>
												Dealer
											</th>
										) : null}
										{canSeeReviewerDetail ? (
											<th
												scope="col"
												className="px-2 py-2 text-right font-semibold"
											>
												Reviewer
											</th>
										) : null}
										<th
											scope="col"
											className="px-3 py-2 text-right font-semibold"
										>
											Final
										</th>
									</tr>
								</thead>
								<tbody>
									{items.map((item) => {
										const dealer = item.self.score;
										const reviewer = item.review?.score ?? null;
										const final = reviewer ?? dealer;
										return (
											<tr key={item.id} className="border-t border-line">
												<td className="px-3 py-2 break-words text-fg">
													<p className="font-medium">{item.title}</p>
													<p className="text-xs text-fg-secondary">
														{item.sectionName}
													</p>
												</td>
												{showDealerColumn ? (
													<td className="px-2 py-2 text-right tabular-nums text-fg-secondary">
														{dealer ?? "—"}
													</td>
												) : null}
												{canSeeReviewerDetail ? (
													<td className="px-2 py-2 text-right tabular-nums text-fg-secondary">
														{reviewer ?? "—"}
													</td>
												) : null}
												<td className="px-3 py-2 text-right whitespace-nowrap font-medium tabular-nums text-fg">
													{final ?? "—"}
													{item.isScored ? ` / ${item.maxScore}` : ""}
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					</Card>
				) : null}

				{checklistQuery.isError ? (
					<Alert
						variant="warning"
						type="banner"
						title={cycleContent.common.loadError}
						primaryAction={{
							label: cycleContent.common.retry,
							onClick: () => void checklistQuery.refetch(),
						}}
					/>
				) : (
					<DeficiencyList
						items={items}
						title={cycleContent.reports.deficiencies}
						showReviewerNote={canSeeReviewerDetail}
						showEvidence
					/>
				)}

				{permissions.canViewHistory ? (
					<Card
						variant="outlined"
						title={cycleContent.reports.auditTrail}
						padding="compact"
					>
						<AuditLogSection
							subjectType="DEALER_AUDIT_INSTANCE"
							subjectId={report.auditId}
							entityName="dealer audit"
							actionMessages={DEALER_AUDIT_ACTION_MESSAGES}
							refreshKey={report.status}
						/>
					</Card>
				) : null}

				<p className="text-xs text-fg-secondary">
					{format(text.generated, {
						date: formatAuditDateTime(report.generatedAt),
					})}
				</p>

				<div className="flex flex-wrap gap-2 print:hidden">
					<Button
						type="button"
						text={text.print}
						Icon={Printer}
						appearance="standard"
						variant="outline"
						onClick={() => window.print()}
					/>
					{canSeeReviewerDetail && isReportAvailableStatus(report.status) ? (
						<Button
							type="button"
							text={cycleContent.reports.resend}
							Icon={Mail}
							appearance="standard"
							variant="outline"
							onClick={() => setIsResendOpen(true)}
						/>
					) : null}
					{report.downloadUrl ? (
						<Button
							type="button"
							text={text.download}
							Icon={Download}
							appearance="standard"
							variant="brand"
							onClick={() =>
								window.open(
									report.downloadUrl ?? "",
									"_blank",
									"noopener,noreferrer",
								)
							}
						/>
					) : null}
				</div>
			</div>

			<ResendReportDialog
				open={isResendOpen}
				auditId={report.auditId}
				onClose={() => setIsResendOpen(false)}
			/>
		</PageSectionLayout>
	);
}
