// modules/audit/dealerAudit/pages/DealerAuditSubmitPage.tsx
//
// The last step for a dealer: one page that says clearly whether everything is
// complete, lists anything missing with a "Go to item" jump, and offers a single
// Submit button. Answers and photos are held until here: Submit sends them all,
// then submits the audit (or the clarification replies).

import { Send } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import type { PageNavigationProps } from "../../../../components/ui/PageNavigation/pageNavigation.types";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import {
	flattenChecklistItems,
	getSectionProgress,
} from "../../shared/execution/audit-execution.utils.ts";
import AuditSubmissionSummary from "../../shared/execution/components/AuditSubmissionSummary";
import { ConfirmActionDialog } from "../components/AuditWorkflowDialogs";
import { DiscardChangesDialog } from "../components/AuditWorkflowActions";
import {
	PageError,
	PageLoading,
	PageNoAccess,
} from "../components/AuditPageStates";
import {
	dealerCycleContent as content,
	formatCycleMessage as format,
} from "../content/dealer-cycle.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { validateAuditForSubmission } from "../schemas/dealer-audit.schemas.ts";
import type { DealerAuditSection } from "../types/dealer-audit.types.ts";
import { useAuditPermissions } from "../hooks/useDealerAuditAccess";
import { useSendDealerAnswers } from "../hooks/useDealerAuditMutations";
import {
	clearAuditDrafts,
	hasDealerDrafts,
	useDealerDraftSections,
} from "../hooks/useChecklistItemDraft";
import { isClarificationStatus } from "../utils/dealer-audit.status.ts";
import {
	useDealerAudit,
	useDealerAuditChecklist,
} from "../hooks/useDealerAudits";

const text = content.submit;

/** What is about to be submitted, section by section. */
function SectionSummary({
	sections,
}: {
	sections: readonly DealerAuditSection[];
}) {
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
								Avg score{" "}
								<span className="font-semibold text-fg">{average}</span>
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
	const send = useSendDealerAnswers();
	const [dialog, setDialog] = useState<"submit" | "discard" | null>(null);

	const serverSections = useMemo(
		() => checklistQuery.data?.sections ?? [],
		[checklistQuery.data],
	);
	const sections = useDealerDraftSections(auditId ?? "", serverSections);
	const items = useMemo(() => flattenChecklistItems(sections), [sections]);
	const audit = auditQuery.data;
	const validation = useMemo(
		() => (audit ? validateAuditForSubmission(items, audit.status) : null),
		[audit, items],
	);

	const navigation: PageNavigationProps = {
		variant: "breadcrumbs",
		ariaLabel: "Submit audit navigation",
		breadcrumbs: [
			{ label: "Home Screen", href: "/" },
			{ label: "My audits", href: DEALER_AUDIT_ROUTES.myAudits },
			...(auditId
				? [
						{
							label: "Checklist",
							href: DEALER_AUDIT_ROUTES.execution.checklist(auditId),
						},
					]
				: []),
			{ label: text.title },
		],
		separator: "›",
	};
	const back = <PageNavigation {...navigation} />;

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
	// Our own submit moves the audit on; don't flash "no access" before leaving.
	if (
		!permissions.canSubmitSelfAssessment &&
		!send.isPending &&
		!send.isSuccess
	) {
		return (
			<PageSectionLayout className="audit-page audit-page-narrow">
				{back}
				<PageNoAccess />
			</PageSectionLayout>
		);
	}

	const handleSubmitSelfAssessment = async (): Promise<void> => {
		await send.mutateAsync(audit);
		void navigate(DEALER_AUDIT_ROUTES.audits.status(audit.id));
	};

	const checklistPath = DEALER_AUDIT_ROUTES.execution.checklist(audit.id);
	const cancel = (): void => {
		if (hasDealerDrafts(audit.id)) setDialog("discard");
		else void navigate(DEALER_AUDIT_ROUTES.myAudits);
	};
	const completed = items.filter((item) => item.self.isComplete).length;
	const total = items.length;
	const isClarifying = isClarificationStatus(audit.status);

	const jumpToItem = (itemId: string): void => {
		void navigate(DEALER_AUDIT_ROUTES.execution.item(audit.id, itemId));
	};

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				navigation={navigation}
				headerText={text.title}
				subtitleText={`${audit.dealerName} · ${text.subtitle}`}
			/>

			<div className="audit-submit-grid">
				<div className="audit-stack audit-submit-side">
					<Card variant="outlined" padding="default">
						<p className="text-sm font-medium tabular-nums text-fg">
							{format(content.myAudits.progress, {
								done: completed,
								total,
							})}
						</p>
						<div
							className="mt-2 h-3 overflow-hidden rounded-full bg-line"
							role="progressbar"
							aria-valuemin={0}
							aria-valuemax={total}
							aria-valuenow={completed}
						>
							<div
								className="h-full rounded-full bg-positive"
								style={{
									width: `${total > 0 ? Math.round((completed / total) * 100) : 0}%`,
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
				</div>

				<div className="audit-stack min-w-0">
					<SectionSummary sections={sections} />

					<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&_button]:w-full sm:[&_button]:w-auto">
						<Button
							type="button"
							text={content.stepper.cancel}
							appearance="standard"
							variant="secondary"
							size="lg"
							disabled={send.isPending}
							onClick={cancel}
						/>
						<Button
							type="button"
							text={content.stepper.backToChecklist}
							appearance="standard"
							variant="outline"
							size="lg"
							disabled={send.isPending}
							onClick={() => void navigate(checklistPath)}
						/>
						<Button
							type="button"
							text={
								isClarifying ? content.stepper.submitResponses : text.submit
							}
							Icon={Send}
							appearance="standard"
							variant="brand"
							size="lg"
							disabled={!validation.valid || send.isPending}
							onClick={() => setDialog("submit")}
						/>
					</div>
				</div>
			</div>

			<ConfirmActionDialog
				open={dialog === "submit"}
				title={text.confirmTitle}
				description={
					send.progress
						? format(content.stepper.sending, send.progress)
						: text.confirmBody
				}
				confirmText={text.confirmAction}
				onClose={() => setDialog(null)}
				onConfirm={handleSubmitSelfAssessment}
			/>
			<DiscardChangesDialog
				open={dialog === "discard"}
				onClose={() => setDialog(null)}
				onDiscard={() => {
					clearAuditDrafts(audit.id);
					void navigate(DEALER_AUDIT_ROUTES.myAudits);
				}}
			/>
		</PageSectionLayout>
	);
}
