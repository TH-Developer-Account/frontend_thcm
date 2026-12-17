// modules/audit/dealerAudit/pages/ReviewQueuePage.tsx
//
// Reviewer's "My audits" (Mine / Awaiting dealer / Completed, nearest deadline
// first) and, with mode="approver", the "waiting for your approval" list.
// Same searchable list, one clear button per audit.

import { ClipboardCheck, Eye, Gavel, Play } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import ApprovalBulkPanel from "../components/ApprovalBulkPanel";
import AuditList from "../components/AuditList";
import type { AuditCardAction } from "../components/AuditSummaryCard";
import { dealerCycleContent as content } from "../content/dealer-cycle.content.ts";
import {
	APPROVER_QUEUE_STATUSES,
	IN_PROGRESS_STATUSES,
	REVIEW_QUEUE_STATUSES,
} from "../utils/dealer-cycle.logic.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import type {
	DealerAuditListItem,
	DealerAuditStatus,
} from "../types/dealer-audit.types.ts";
import {
	useAllDealerAudits,
	useAuditReminders,
} from "../hooks/useDealerAudits";
import { useStartReview } from "../hooks/useDealerAuditMutations";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import AuditReminderBanner from "../../shared/execution/components/AuditReminderBanner";
import Card from "../../../../components/common/Card";

const reviewerText = content.queue.reviewer;
const approverText = content.queue.approver;

type QueueTab = "MINE" | "IN_PROGRESS" | "AWAITING" | "COMPLETED";

const TAB_STATUSES: Record<QueueTab, readonly DealerAuditStatus[]> = {
	MINE: [
		...REVIEW_QUEUE_STATUSES.TO_REVIEW,
		...REVIEW_QUEUE_STATUSES.IN_REVIEW,
	],
	IN_PROGRESS: IN_PROGRESS_STATUSES.REVIEWER,
	AWAITING: REVIEW_QUEUE_STATUSES.WITH_DEALER,
	COMPLETED: REVIEW_QUEUE_STATUSES.COMPLETED,
};

const TAB_LABELS: Record<QueueTab, string> = {
	MINE: "Assigned to me",
	IN_PROGRESS: "In progress",
	AWAITING: "Awaiting dealer",
	COMPLETED: "Completed",
};

const TABS: readonly QueueTab[] = [
	"MINE",
	"IN_PROGRESS",
	"AWAITING",
	"COMPLETED",
];
// Tabs overlap, so each status is asked for once.
const QUEUE_STATUSES = [...new Set(TABS.flatMap((tab) => TAB_STATUSES[tab]))];

interface ReviewQueuePageProps {
	mode: "reviewer" | "approver";
}

export default function ReviewQueuePage({ mode }: ReviewQueuePageProps) {
	const navigate = useNavigate();
	const isApprover = mode === "approver";
	const [tab, setTab] = useState<QueueTab>("MINE");
	const audits = useAllDealerAudits(
		isApprover ? APPROVER_QUEUE_STATUSES : QUEUE_STATUSES,
	);

	const startReview = useStartReview();

	const inTab = (value: QueueTab) =>
		audits.items.filter((audit) => TAB_STATUSES[value].includes(audit.status));

	// One quarter-end warning for the list, taken from the most urgent audit.
	const mostUrgent = isApprover
		? undefined
		: [...inTab("MINE")].sort((a, b) =>
				(a.dueAt ?? "9").localeCompare(b.dueAt ?? "9"),
			)[0];
	const quarterReminders = useAuditReminders(mostUrgent, "INTERNAL").filter(
		(reminder) => reminder.id.startsWith("period-"),
	);

	/** Starts the review and opens the parameters in one tap. */
	const start = (auditId: string) =>
		startReview.mutate(auditId, {
			onSuccess: () =>
				void navigate(DEALER_AUDIT_ROUTES.execution.checklist(auditId)),
		});

	const buildAction = (audit: DealerAuditListItem): AuditCardAction => {
		if (isApprover) {
			return {
				label: approverText.action,
				Icon: Gavel,
				onClick: () => navigate(DEALER_AUDIT_ROUTES.audits.approval(audit.id)),
			};
		}
		if (audit.status === "UNDER_REVIEW") {
			return {
				label: reviewerText.action.continue,
				Icon: ClipboardCheck,
				onClick: () =>
					navigate(DEALER_AUDIT_ROUTES.execution.checklist(audit.id)),
			};
		}
		if (REVIEW_QUEUE_STATUSES.TO_REVIEW.includes(audit.status)) {
			return {
				label: reviewerText.action.start,
				Icon: Play,
				disabled: startReview.isPending,
				onClick: () => start(audit.id),
			};
		}
		return {
			label: reviewerText.action.view,
			Icon: Eye,
			onClick: () => navigate(DEALER_AUDIT_ROUTES.audits.status(audit.id)),
		};
	};

	const title = isApprover ? approverText.title : "My audits";
	// const subtitle = isApprover ? approverText.subtitle : reviewerText.subtitle;
	const emptyText = isApprover ? approverText.empty : reviewerText.empty;

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				headerText={title}
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Review Queue Navigation",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "Review Queue" },
					],
					separator: "›",
				}}
			/>

			<AuditReminderBanner reminders={quarterReminders} />
			{startReview.error ? (
				<Alert
					variant="error"
					title={getAuditActionErrorMessage(startReview.error, "audit")}
				/>
			) : null}

			<Card
				variant="outlined"
				padding="default"
				title={
					!isApprover ? (
						<FilterTabs<QueueTab>
							items={TABS.map((value) => ({
								value,
								label: TAB_LABELS[value],
								count: audits.isLoading ? undefined : inTab(value).length,
							}))}
							value={tab}
							onChange={setTab}
							ariaLabel={title}
							className="border-b-none px-0 py-0"
						/>
					) : null
				}
			>
				{isApprover && !audits.isLoading && !audits.errorMessage ? (
					<ApprovalBulkPanel
						audits={audits.items}
						emptyTitle={emptyText}
						onOpen={(auditId) =>
							navigate(DEALER_AUDIT_ROUTES.audits.approval(auditId))
						}
					/>
				) : (
					<AuditList
						key={mode + tab}
						audits={isApprover ? audits.items : inTab(tab)}
						ariaLabel={title}
						loading={audits.isLoading}
						errorMessage={audits.errorMessage}
						onRetry={() => void audits.refetch()}
						getAction={buildAction}
						defaultSort="dueAt"
						showReviewer={isApprover}
						emptyTitle={emptyText}
					/>
				)}
			</Card>
		</PageSectionLayout>
	);
}
