// modules/audit/dealerAudit/pages/MyAuditsPage.tsx
//
// The dealer's home screen: All / Active / In progress / Completed tabs, a table on desktop
// and cards on phones, each audit with ONE obvious button for the next step
// (Start / Continue / Review & submit / Fix flagged items / See status /
// View report). Search and sort are built into the list.

import {
	ClipboardList,
	FileText,
	Hourglass,
	Play,
	Send,
	Wrench,
	type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import AuditList from "../components/AuditList";
import type { AuditCardAction } from "../components/AuditSummaryCard";
import { dealerCycleContent as content } from "../content/dealer-cycle.content.ts";
import {
	getDealerPrimaryAction,
	IN_PROGRESS_STATUSES,
	sortAuditsForDealer,
	type DealerPrimaryActionKey,
} from "../utils/dealer-cycle.logic.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import { useAllDealerAudits } from "../hooks/useDealerAudits";
import { hasDealerDrafts } from "../hooks/useChecklistItemDraft";

const text = content.myAudits;

type MyAuditsTab = "ALL" | "ACTIVE" | "IN_PROGRESS" | "COMPLETED";

const isCompleted = (audit: DealerAuditListItem): boolean =>
	getDealerPrimaryAction(audit) === "viewReport" ||
	["CANCELLED", "EXPIRED", "REJECTED"].includes(audit.status);

const PRIMARY_ICONS: Record<DealerPrimaryActionKey, LucideIcon> = {
	start: Play,
	continue: ClipboardList,
	submit: Send,
	fix: Wrench,
	viewStatus: Hourglass,
	viewReport: FileText,
};

const getRoute = (key: DealerPrimaryActionKey, auditId: string): string => {
	switch (key) {
		case "start":
		case "continue":
		case "fix":
			return DEALER_AUDIT_ROUTES.execution.checklist(auditId);
		case "submit":
			return DEALER_AUDIT_ROUTES.audits.submit(auditId);
		case "viewStatus":
			return DEALER_AUDIT_ROUTES.audits.status(auditId);
		case "viewReport":
			return DEALER_AUDIT_ROUTES.audits.report(auditId);
	}
};

export default function MyAuditsPage() {
	const navigate = useNavigate();
	const audits = useAllDealerAudits();
	const [tab, setTab] = useState<MyAuditsTab>("ALL");
	const sorted = useMemo(
		() => sortAuditsForDealer(audits.items),
		[audits.items],
	);
	const completed = sorted.filter(isCompleted);
	const active = sorted.filter((audit) => !isCompleted(audit));
	const inProgress = sorted.filter(
		(audit) =>
			IN_PROGRESS_STATUSES.DEALER.includes(audit.status) ||
			(audit.status === "DRAFT" && hasDealerDrafts(audit.id)),
	);
	const lists = {
		ALL: sorted,
		ACTIVE: active,
		IN_PROGRESS: inProgress,
		COMPLETED: completed,
	};

	const buildAction = (audit: DealerAuditListItem): AuditCardAction => {
		const key = getDealerPrimaryAction(audit);
		return {
			label: text.primary[key],
			Icon: PRIMARY_ICONS[key],
			onClick: () => navigate(getRoute(key, audit.id)),
		};
	};

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader headerText={text.title} subtitleText={text.subtitle} />

			<div className="audit-stack">
				<FilterTabs<MyAuditsTab>
					items={[
						{ value: "ALL", label: "All", count: sorted.length },
						{ value: "ACTIVE", label: "Active", count: active.length },
						{
							value: "IN_PROGRESS",
							label: "In progress",
							count: inProgress.length,
						},
						{ value: "COMPLETED", label: "Completed", count: completed.length },
					]}
					value={tab}
					onChange={setTab}
					ariaLabel={text.title}
				/>
				<AuditList
					key={tab}
					audits={lists[tab]}
					ariaLabel={text.title}
					loading={audits.isLoading}
					errorMessage={audits.errorMessage}
					onRetry={() => void audits.refetch()}
					getAction={buildAction}
					emptyTitle={tab === "ALL" ? text.empty : "Nothing in this tab"}
					emptyHelp={tab === "ALL" ? text.emptyHelp : undefined}
				/>
			</div>
		</PageSectionLayout>
	);
}
