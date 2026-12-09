// Target: layout/MainContentWrapper.tsx
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { Outlet, useLocation } from "react-router-dom";

// import ModuleHeader from "../components/ui/ModuleHeader";
import { useSidebarPermissions } from "../hooks/useSidebarPermission";
import { adminSidebar } from "../modules/admin/admin.sidebar";
import { marketingSidebar } from "../modules/marketing/marketing.sidebar";
import { handoutsSidebar } from "../modules/marketing/handouts/handouts.sidebar";
import { DashboardLayout } from "./DashboardLayout";
import { vendorSidebar } from "../modules/vendorOnboarding/vendor.sidebar";
import { workflowSidebar } from "../modules/workflows/utils/workflow.sidebar";
import { medicalClaimSidebar } from "../modules/medicalReimbursment/utils/medical-claim.sidebar";
import { guestSidebar } from "../modules/guest/GuestSidebar";
import { useDealerAuditSidebar } from "../modules/audit/dealerAudit/dealerAudit.sidebar";
import { useFactoryAuditSidebar } from "../modules/audit/factoryAudit/factoryAudit.sidebar";
import Header from "../components/ui/Header";
import { cppSidebar } from "../modules/cpp/utils/cpp.sidebar";

const MOBILE_SIDEBAR_QUERY = "(max-width: 767px)";

type SidebarState = {
  isOpen: boolean;
  openedAtPathname: string | null;
};

const subscribeToMobileViewport = (onStoreChange: () => void) => {
  const mediaQuery = window.matchMedia(MOBILE_SIDEBAR_QUERY);

  mediaQuery.addEventListener("change", onStoreChange);

  return () => {
    mediaQuery.removeEventListener("change", onStoreChange);
  };
};

const getMobileViewportSnapshot = () =>
  window.matchMedia(MOBILE_SIDEBAR_QUERY).matches;

const getMobileViewportServerSnapshot = () => false;

export default function MainContentWrapper() {
  const location = useLocation();

  const [sidebarState, setSidebarState] = useState<SidebarState>({
    isOpen: false,
    openedAtPathname: null,
  });

  const isMobileViewport = useSyncExternalStore(
    subscribeToMobileViewport,
    getMobileViewportSnapshot,
    getMobileViewportServerSnapshot,
  );

  const dealerAuditSidebar = useDealerAuditSidebar();
  const factoryAuditSidebar = useFactoryAuditSidebar();

  const sidebarItems = useMemo(() => {
    const path = location.pathname;

    if (path.startsWith("/marketing")) {
      return marketingSidebar;
    }

    if (path.startsWith("/admin")) {
      return adminSidebar;
    }
    if (path.startsWith("/vendor")) {
      return vendorSidebar;
    }
    if (path.startsWith("/workflow")) {
      return workflowSidebar;
    }
    if (path.startsWith("/medi-claim")) {
      return medicalClaimSidebar;
    }
    if (path.startsWith("/guest")) {
      return guestSidebar;
    }
    if (path.startsWith("/handouts")) {
      return handoutsSidebar;
    }
    if (path.startsWith("/cpp")) return cppSidebar;
    if (path.startsWith("/audit/dealer")) {
      return dealerAuditSidebar;
    }
    if (path.startsWith("/audit/factory")) {
      return factoryAuditSidebar;
    }

    return [];
  }, [location.pathname, dealerAuditSidebar, factoryAuditSidebar]);

  const filteredSidebar = useSidebarPermissions(sidebarItems);

  const handleToggleSidebar = useCallback(() => {
    setSidebarState((previous) => ({
      isOpen: !previous.isOpen,
      openedAtPathname: location.pathname,
    }));
  }, [location.pathname]);

  const handleCloseSidebar = useCallback(() => {
    setSidebarState((previous) => {
      if (!previous.isOpen) {
        return previous;
      }

      return {
        isOpen: false,
        openedAtPathname: null,
      };
    });
  }, []);

  const isSidebarOpen =
    sidebarState.isOpen &&
    (!isMobileViewport || sidebarState.openedAtPathname === location.pathname);

  return (
    <DashboardLayout
      isSidebarOpen={isSidebarOpen}
      onToggleSidebar={handleToggleSidebar}
      onCloseSidebar={handleCloseSidebar}
      sidebarItems={filteredSidebar}
      header={<Header />}
    >
      <Outlet />
    </DashboardLayout>
  );
}
