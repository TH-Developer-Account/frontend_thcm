import { useMemo } from "react";
import {
	Building2,
	ClipboardCheck,
	ClipboardList,
	FileCheck2,
	FilePlus,
	Gavel,
	LayoutDashboard,
	ListChecks,
	Rocket,
	Table,
	UserCheck,
	Activity,
	Users,
} from "lucide-react";

import type { SidebarItem } from "../../../layout/layout.types";
import type { DealerAuditPermissions } from "./utils/dealer-audit.permissions.ts";
import { DEALER_AUDIT_ROUTES } from "./dealer-audit.routes.ts";
import { useDealerAuditSession } from "./hooks/useDealerAuditAccess";

type MenuRole = "admin" | "reviewer" | "approver" | "other";

const getMenuRole = (permissions: DealerAuditPermissions): MenuRole => {
	if (permissions.canCreateAudit || permissions.canManageTemplates) {
		return "admin";
	}
	if (permissions.canSubmitReview) return "reviewer";
	if (permissions.canApprove) return "approver";
	return "other";
};

type DealerAuditSidebarItem = Omit<SidebarItem, "children"> & {
	/** Page permission needed to show the item. */
	show?: keyof DealerAuditPermissions;
	/** Pages a role may open but does not need in its menu. */
	hideFor?: readonly MenuRole[];
	children?: DealerAuditSidebarItem[];
};

/**
 * Sidebar visibility is a convenience only. Page access is enforced by
 * DealerAuditGuard and, authoritatively, by the backend.
 */
const dealerAuditSidebar: DealerAuditSidebarItem[] = [
	{
		id: "dashboard",
		label: "Dashboard",
		icon: <LayoutDashboard size={20} />,
		link: DEALER_AUDIT_ROUTES.dashboard,
		show: "canView",
	},
	{
		id: "my-audits",
		label: "My Audits",
		icon: <ClipboardCheck size={20} />,
		link: DEALER_AUDIT_ROUTES.myAudits,
		show: "canViewMyAudits",
		hideFor: ["admin"],
	},
	{
		id: "review-queue",
		label: "My Audits",
		icon: <UserCheck size={20} />,
		link: DEALER_AUDIT_ROUTES.reviewQueue,
		show: "canViewReviewQueue",
		hideFor: ["admin"],
	},
	{
		id: "approvals",
		label: "Approvals",
		icon: <Gavel size={20} />,
		link: DEALER_AUDIT_ROUTES.approvals,
		show: "canViewApprovals",
		hideFor: ["admin"],
	},

	{
		id: "tracker",
		label: "Audit Tracker",
		icon: <Activity size={20} />,
		link: DEALER_AUDIT_ROUTES.tracker,
		show: "canViewTracker",
		hideFor: ["reviewer", "approver"],
		children: [
			{
				id: "tracker-dealers",
				label: "By dealer",
				link: DEALER_AUDIT_ROUTES.trackerByDealer,
				icon: <Building2 size={18} />,
				show: "canViewTracker",
			},
			{
				id: "tracker-reviewers",
				label: "By reviewer",
				link: DEALER_AUDIT_ROUTES.trackerByReviewer,
				icon: <UserCheck size={18} />,
				show: "canViewTracker",
			},
			{
				id: "tracker-all",
				label: "All audits",
				link: DEALER_AUDIT_ROUTES.tracker,
				icon: <ListChecks size={18} />,
				show: "canViewTracker",
			},
		],
	},
	{
		id: "dealer-users",
		label: "Dealer Users",
		icon: <Users size={20} />,
		link: DEALER_AUDIT_ROUTES.dealerUsers,
		show: "canViewDealerUsers",
	},
	{
		id: "audits",
		label: "Audits",
		icon: <ClipboardCheck size={20} />,
		link: DEALER_AUDIT_ROUTES.audits.root,
		show: "canViewAllAudits",
		hideFor: ["reviewer", "approver"],
		children: [
			{
				id: "audits-list",
				label: "Listing",
				link: DEALER_AUDIT_ROUTES.audits.list,
				icon: <ListChecks size={18} />,
				show: "canViewAllAudits",
			},
			{
				id: "cycles-create",
				label: "Create",
				link: DEALER_AUDIT_ROUTES.cycles.create,
				icon: <Rocket size={18} />,
				show: "canCreateAudit",
			},
		],
	},
	{
		id: "checklist",
		label: "Templates",
		icon: <ClipboardList size={20} />,
		link: DEALER_AUDIT_ROUTES.template.root,
		show: "canViewChecklists",
		hideFor: ["reviewer", "approver"],
		children: [
			{
				id: "checklist-list",
				label: "Listing",
				link: DEALER_AUDIT_ROUTES.template.list,
				icon: <Table size={18} />,
				show: "canViewChecklists",
			},
			{
				id: "checklist-create",
				label: "Create",
				link: DEALER_AUDIT_ROUTES.template.create,
				icon: <FilePlus size={18} />,
				show: "canManageTemplates",
			},
		],
	},
	{
		id: "audit-reports",
		label: "Audit Reports",
		icon: <FileCheck2 size={20} />,
		link: DEALER_AUDIT_ROUTES.reports.root,
		show: "canDownloadReport",
	},
];

const filterSidebar = (
	items: DealerAuditSidebarItem[],
	permissions: DealerAuditPermissions,
	role: MenuRole,
): DealerAuditSidebarItem[] =>
	items
		.filter(
			(item) =>
				(!item.show || permissions[item.show]) && !item.hideFor?.includes(role),
		)
		.map((item) =>
			item.children
				? {
						...item,
						children: filterSidebar(item.children, permissions, role),
					}
				: item,
		);

/** Sidebar items the current user is allowed to see. */
export function useDealerAuditSidebar(): SidebarItem[] {
	const { permissions } = useDealerAuditSession();
	return useMemo(
		() =>
			filterSidebar(dealerAuditSidebar, permissions, getMenuRole(permissions)),
		[permissions],
	);
}
