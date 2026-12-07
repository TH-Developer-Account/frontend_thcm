// modules/audit/dealerAudit/pages/DealerAuditReportsPage.tsx
//
// Every finished audit and its final score in one place, newest first, with
// search and sorting. Open a report, or email it again to chosen people.
// AuditReportList is also used by the dashboard, so the page chrome (layout,
// header, breadcrumbs, card) lives in the default export only.

import { FileText, Mail } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import AuditList from "../components/AuditList";
import { dealerCycleContent as content } from "../content/dealer-cycle.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import type { DealerAuditStatus } from "../types/dealer-audit.types.ts";
import { useDealerAuditSession } from "../hooks/useDealerAuditAccess";
import { useAllDealerAudits } from "../hooks/useDealerAudits";
import { ResendReportDialog } from "../components/AuditWorkflowDialogs";

const text = content.reports;
const REPORT_STATUSES: readonly DealerAuditStatus[] = [
	"APPROVED",
	"IMPROVEMENT_REQUIRED",
	"CLOSED",
];

export function AuditReportList() {
	const navigate = useNavigate();
	const { permissions } = useDealerAuditSession();
	const [resendAuditId, setResendAuditId] = useState<string | null>(null);
	const audits = useAllDealerAudits(REPORT_STATUSES);
	// Emailing a report is for admins and reviewers, never dealers.
	const canResend =
		permissions.canReassignReviewer || permissions.canSubmitReview;

	return (
		<>
			<AuditList
				audits={audits.items}
				ariaLabel={text.title}
				loading={audits.isLoading}
				errorMessage={audits.errorMessage}
				onRetry={() => void audits.refetch()}
				defaultSort="updatedAt"
				getAction={(audit) => ({
					label: content.myAudits.primary.viewReport,
					Icon: FileText,
					onClick: () => navigate(DEALER_AUDIT_ROUTES.audits.report(audit.id)),
				})}
				secondary={
					canResend
						? (audit) => (
								<Button
									type="button"
									text={text.resend}
									Icon={Mail}
									appearance="standard"
									variant="outline"
									size="sm"
									onClick={() => setResendAuditId(audit.id)}
								/>
							)
						: undefined
				}
				emptyTitle={text.empty}
				emptyHelp={text.emptyHelp}
			/>

			<ResendReportDialog
				open={resendAuditId !== null}
				auditId={resendAuditId}
				onClose={() => setResendAuditId(null)}
			/>
		</>
	);
}

export default function DealerAuditReportsPage() {
	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				headerText={text.title}
				// subtitleText={text.subtitle}
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: text.title,
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "Dashboard", href: DEALER_AUDIT_ROUTES.dashboard },
						{ label: text.title },
					],
					separator: "›",
				}}
			/>

			<Card>
				<div className="audit-stack">
					<AuditReportList />
				</div>
			</Card>
		</PageSectionLayout>
	);
}
