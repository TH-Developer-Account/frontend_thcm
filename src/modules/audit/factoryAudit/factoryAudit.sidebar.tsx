// modules/audit/factoryAudit/factoryAudit.sidebar.tsx
//
// Mirrors dealerAudit.sidebar.tsx's pattern. Deliberately simpler: Factory
// Audit has no role model (admin vs auditor vs reviewer) — isAdmin alone
// drives both canManageTemplates and canScheduleAudits identically (see
// factory-audit.permissions.ts) — so there's no MenuRole/hideFor concept
// to replicate here, only the `show` permission gate.
//
// Restructured to match Dealer Audit's shape: Dashboard, then an Audits
// group (Listing + Schedule Audit) and a Templates group (Listing +
// Create), each gated on the one permission flag that governs it. Group
// headers carry no `link` of their own (just icon + label + children) —
// SidebarLayout only needs a `link` on a leaf item; a header with
// children toggles open/closed on click.

import { useMemo } from "react";
import {
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  FilePlus,
  LayoutDashboard,
  ListChecks,
} from "lucide-react";

import type { SidebarItem } from "../../../layout/layout.types";
import type { FactoryAuditPermissions } from "./utils/factory-audit.permissions.ts";
import { FACTORY_AUDIT_ROUTES } from "./factory-audit.routes.ts";
import { useFactoryAuditSession } from "./hooks/useFactoryAuditAccess.ts";

type FactoryAuditSidebarItem = Omit<SidebarItem, "children"> & {
  /** Page permission needed to show the item. Omit to always show. */
  show?: keyof FactoryAuditPermissions;
  children?: FactoryAuditSidebarItem[];
};

/**
 * Sidebar visibility is a convenience only. Page access is enforced by
 * FactoryAuditGuard and, authoritatively, by the backend.
 */
const factoryAuditSidebar: FactoryAuditSidebarItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard size={20} />,
    link: FACTORY_AUDIT_ROUTES.dashboard,
  },
  {
    id: "audits",
    label: "Audits",
    icon: <ClipboardCheck size={20} />,
    show: "canScheduleAudits",
    link: FACTORY_AUDIT_ROUTES.instances.list,
  },
  {
    id: "templates",
    label: "Templates",
    icon: <ClipboardList size={20} />,
    show: "canManageTemplates",
    link: FACTORY_AUDIT_ROUTES.template.list,
  },
];

const filterSidebar = (
  items: FactoryAuditSidebarItem[],
  permissions: FactoryAuditPermissions,
): FactoryAuditSidebarItem[] =>
  items
    .filter((item) => !item.show || permissions[item.show])
    .map((item) =>
      item.children
        ? { ...item, children: filterSidebar(item.children, permissions) }
        : item,
    );

/** Sidebar items the current user is allowed to see. */
export function useFactoryAuditSidebar(): SidebarItem[] {
  const { permissions } = useFactoryAuditSession();
  return useMemo(
    () => filterSidebar(factoryAuditSidebar, permissions),
    [permissions],
  );
}
