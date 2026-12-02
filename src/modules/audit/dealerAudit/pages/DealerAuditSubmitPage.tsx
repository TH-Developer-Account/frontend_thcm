// modules/audit/dealerAudit/pages/DealerAuditSubmitPage.tsx
//
// The last step for a dealer: one page that says clearly whether everything is
// complete, lists anything missing with a "Go to item" jump, and offers a single
// Submit button. Validation uses server-confirmed checklist data only.

import { Send } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils";
import {
	flattenChecklistItems,
	getSectionProgress,
} from "../../shared/execution/audit-execution.utils";
import AuditSubmissionSummary from "../../shared/execution/components/AuditSubmissionSummary";
import { ConfirmActionDialog } from "../components/AuditWorkflowDialogs";
import {
	PageError,
	PageLoading,
	PageNoAccess,
} from "../cycle/components/AuditPageStates";
import {
	dealerCycleContent as content,
	formatCycleMessage as format,
} from "../cycle/dealer-cycle.content";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes";
import { validateAuditForSubmission } from "../dealer-audit.schemas";
import type { DealerAuditSection } from "../dealer-audit.types";
import { useAuditPermissions } from "../hooks/useDealerAuditAccess";
import { useSubmitAudit } from "../hooks/useDealerAuditMutations";
import {
	useDealerAudit,
	useDealerAuditChecklist,
} from "../hooks/useDealerAudits";

const text = content.submit;

/** What is about to be submitted, section by section. */
function SectionSummary({ sections }: { sections: readonly DealerAuditSection[] }) {
	return (
		<Card variant="outlined" title="Summary" padding="compact">
			<ul className="divide-y divide-line">
				{sections.map((section) => {
					const progress = getSectionProgress(section);
					const photos = section.items.reduce(
						(sum, item) => sum + item.self.evidence.length,
						0,
					);
					const scores = section.items.flatMap((item) =>
						item.isScored && item.self.score !== null ? [item.self.score] : [],
					);
					const average = scores.length
						? (
								scores.reduce((sum, score) => sum + score, 0) / scores.length
							).toFixed(1)
						: "—";
					return (
						<li
							key={section.id}
							className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
						>
							<div className="min-w-0">
								<p className="break-words text-sm font-medium text-fg">
									{section.name}
								</p>
								<p className="text-xs tabular-nums text-fg-secondary">
									{progress.completed}/{progress.total} items · {photos} photos
								</p>
							</div>
							<p className="shrink-0 text-sm tabular-nums text-fg-secondary">
								Avg score <span className="font-semibold text-fg">{average}</span>
							</p>
						</li>
					);
				})}
			</ul>
		</Card>
	);
}

export default function DealerAuditSubmitPage() {
	const { auditId } = useParams();
	const navigate = useNavigate();
	const auditQuery = useDealerAudit(auditId);
	const checklistQuery = useDealerAuditChecklist(auditId);
	const permissions = useAuditPermissions(auditQuery.data);
	const submit = useSubmitAudit();
	const [isConfirmOpen, setIsConfirmOpen] = useState(false);

	const items = useMemo(
		() =>
			checklistQuery.data
				? flattenChecklistItems(checklistQuery.data.sections)
				: [],
		[checklistQuery.data],
	);
	const audit = auditQuery.data;
	const validation = useMemo(
		() => (audit ? validateAuditForSubmission(items, audit.status) : null),
		[audit, items],
	);

	const back = (
		<PageNavigation
			variant="button"
			direction="back"
			ariaLabel="Back"
			to={
				auditId
					? DEALER_AUDIT_ROUTES.execution.checklist(auditId)
					: DEALER_AUDIT_ROUTES.myAudits
			}
		/>
	);

	if (auditQuery.isLoading || checklistQuery.isLoading) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				<PageLoading />
			</PageSectionLayout>
		);
	}
	if (auditQuery.isError || checklistQuery.isError || !audit || !validation) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				{back}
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
	if (!permissions.canSubmitSelfAssessment) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				{back}
				<PageNoAccess />
			</PageSectionLayout>
		);
	}

	const handleSubmitSelfAssessment = async (): Promise<void> => {
		await submit.mutateAsync({ auditId: audit.id, version: audit.version });
		setIsConfirmOpen(false);
		navigate(DEALER_AUDIT_ROUTES.audits.status(audit.id));
	};

	const jumpToItem = (itemId: string): void => {
		void navigate(DEALER_AUDIT_ROUTES.execution.item(audit.id, itemId));
	};

	return (
		<PageSectionLayout className="audit-page audit-page-narrow">
			{back}
			<PageHeader
				headerText={text.title}
				subtitleText={`${audit.dealerName} · ${text.subtitle}`}
			/>

			<div className="audit-stack">
				<Card variant="outlined" padding="default">
					<p className="text-sm font-medium tabular-nums text-fg">
						{format(content.myAudits.progress, {
							done: audit.completedItems,
							total: audit.totalItems,
						})}
					</p>
					<div
						className="mt-2 h-3 overflow-hidden rounded-full bg-line"
						role="progressbar"
						aria-valuemin={0}
						aria-valuemax={audit.totalItems}
						aria-valuenow={audit.completedItems}
					>
						<div
							className="h-full rounded-full bg-positive"
							style={{
								width: `${audit.totalItems > 0 ? Math.round((audit.completedItems / audit.totalItems) * 100) : 0}%`,
							}}
						/>
					</div>
				</Card>

				{validation.valid ? (
					<Alert type="banner" variant="success" title={text.allDone} />
				) : (
					<AuditSubmissionSummary
						result={validation}
						heading="Still to complete"
						onJumpToItem={jumpToItem}
					/>
				)}

				<SectionSummary sections={checklistQuery.data?.sections ?? []} />

				<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
					<Button
						type="button"
						text="Back to checklist"
						fullWidth
						appearance="standard"
						variant="outline"
						size="xl"
						onClick={() =>
							void navigate(DEALER_AUDIT_ROUTES.execution.checklist(audit.id))
						}
					/>
					<Button
						type="button"
						text={text.submit}
						fullWidth
						Icon={Send}
						appearance="standard"
						variant="brand"
						size="xl"
						disabled={!validation.valid}
						onClick={() => setIsConfirmOpen(true)}
					/>
				</div>
			</div>

			<ConfirmActionDialog
				open={isConfirmOpen}
				title={text.confirmTitle}
				description={text.confirmBody}
				confirmText={text.confirmAction}
				onClose={() => setIsConfirmOpen(false)}
				onConfirm={handleSubmitSelfAssessment}
			/>
		</PageSectionLayout>
	);
}
