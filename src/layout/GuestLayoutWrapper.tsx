import { useCallback, useState, useSyncExternalStore } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { DashboardLayout } from "./DashboardLayout";
import { guestSidebar } from "../modules/guest/GuestSidebar";
import Header from "../components/ui/Header";
import { MAIN_CONTENT_ID } from "./MainLayout";
import { SkipLink } from "./SkipLink";

/** Guest pages shown full-width like the staff home screen (no sidebar). */
const GUEST_HOME_ROUTES = ["/guest/home"];

const MOBILE_SIDEBAR_QUERY = "(max-width: 767px)";

type SidebarState = {
	isOpen: boolean;
	openedAtPathname: string | null;
};

const subscribeToMobileViewport = (onStoreChange: () => void) => {
	const mediaQuery = window.matchMedia(MOBILE_SIDEBAR_QUERY);
	mediaQuery.addEventListener("change", onStoreChange);
	return () => mediaQuery.removeEventListener("change", onStoreChange);
};

const getMobileViewportSnapshot = () =>
	window.matchMedia(MOBILE_SIDEBAR_QUERY).matches;

const getMobileViewportServerSnapshot = () => false;

export default function GuestLayoutWrapper() {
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

	const handleToggleSidebar = useCallback(() => {
		setSidebarState((previous) => ({
			isOpen: !previous.isOpen,
			openedAtPathname: location.pathname,
		}));
	}, [location.pathname]);

	const handleCloseSidebar = useCallback(() => {
		setSidebarState((previous) =>
			previous.isOpen ? { isOpen: false, openedAtPathname: null } : previous,
		);
	}, []);

	const isSidebarOpen =
		sidebarState.isOpen &&
		(!isMobileViewport || sidebarState.openedAtPathname === location.pathname);

	// Home: same layout as the staff home screen (HomeLayout), no sidebar.
	if (GUEST_HOME_ROUTES.includes(location.pathname.replace(/\/+$/, ""))) {
		return (
			<div className="home-layout">
				<SkipLink targetId={MAIN_CONTENT_ID} />
				<header className="home-layout-header">
					<div className="home-layout-header-inner">
						<Header />
					</div>
				</header>
				<main
					id={MAIN_CONTENT_ID}
					tabIndex={-1}
					className="home-layout-main scrollbar-sleek"
				>
					<Outlet />
				</main>
			</div>
		);
	}

	return (
		<DashboardLayout
			isSidebarOpen={isSidebarOpen}
			onToggleSidebar={handleToggleSidebar}
			onCloseSidebar={handleCloseSidebar}
			sidebarItems={guestSidebar}
			header={<Header />}
		>
			<Outlet />
		</DashboardLayout>
	);
}
