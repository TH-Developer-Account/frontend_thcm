import { useCallback, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FilePlusCorner } from "lucide-react";

import CppListingTable from "../components/CppListingTable";
import { useCppListing } from "../hooks/useCppListing";
import { toCppListingRow } from "../helpers/cpp.mapper";
import { CPP_ACCESS } from "../utils/cpp.access";
import { getCppEditRoute, getCppRowRoute } from "../utils/cpp.columns";
import { CPP_LISTING_TABS, DEFAULT_CPP_TAB } from "../utils/cpp.constants";
import type { CppListingRow, CppListingTab } from "../types/cpp.types";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import { PageHeader } from "../../../components/ui/PageHeader";
import Button from "../../../components/common/Button";
import { useAuth } from "../../../context/Auth/AuthContext";
import { getApiErrorMessage } from "../../../utils/apiError.helper";

const toTab = (value: string | null, isAdmin: boolean): CppListingTab => {
	const tab = value as CppListingTab;
	if (!CPP_LISTING_TABS.includes(tab)) return DEFAULT_CPP_TAB;
	return tab === "all" && !isAdmin ? DEFAULT_CPP_TAB : tab;
};

const CppListingPage = () => {
	const navigate = useNavigate();
	const { user, can } = useAuth();
	const { admin, editRequests } = CPP_ACCESS;
	const isAdmin = can(admin.action, admin.app, admin.module);
	const canCreate = can(
		editRequests.action,
		editRequests.app,
		editRequests.module,
	);
	const [searchParams, setSearchParams] = useSearchParams();
	const tabParam = searchParams.get("tab");
	const urlTab = toTab(tabParam, isAdmin);

	const listing = useCppListing({ initialTab: urlTab });
	const { tab: currentTab, handleTabChange: changeListingTab } = listing;
	const reportsHidden = listing.hasLoaded && !listing.canSeeReports;

	// URL is the source of truth for the tab (same pattern as medical claims).
	useEffect(() => {
		// Reports the user cannot see: the effect below moves them to My requests.
		if (urlTab === "reports" && reportsHidden) return;
		if (tabParam !== urlTab) {
			setSearchParams(
				(current) => {
					const next = new URLSearchParams(current);
					next.set("tab", urlTab);
					return next;
				},
				{ replace: true },
			);
		}
		if (urlTab !== currentTab) changeListingTab(urlTab);
	}, [
		changeListingTab,
		currentTab,
		reportsHidden,
		setSearchParams,
		tabParam,
		urlTab,
	]);

	useEffect(() => {
		if (!reportsHidden || urlTab !== "reports") return;
		setSearchParams(
			(current) => {
				const next = new URLSearchParams(current);
				next.set("tab", DEFAULT_CPP_TAB);
				return next;
			},
			{ replace: true },
		);
		changeListingTab(DEFAULT_CPP_TAB);
	}, [changeListingTab, reportsHidden, setSearchParams, urlTab]);

	const rowsForTable = useMemo(
		() => listing.rows.map(toCppListingRow),
		[listing.rows],
	);

	const handleTabChange = useCallback(
		(tab: CppListingTab) => {
			listing.handleTabChange(tab);
			setSearchParams({ tab }, { replace: true });
		},
		[listing, setSearchParams],
	);

	const handleViewRow = useCallback(
		(row: CppListingRow) => navigate(getCppRowRoute(row)),
		[navigate],
	);

	// Edit opens the stepper form (drafts, and clarification requests).
	const handleEditRow = useCallback(
		(row: CppListingRow) => navigate(getCppEditRoute(row)),
		[navigate],
	);

	return (
		<PageSectionLayout>
			<PageHeader
				headerText="Contract & Price Panel Committe"
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "CPP listing location",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "Contract & Price Panel Committe" },
					],
					separator: "›",
				}}
				headerChildren={
					canCreate ? (
						<Button
							type="button"
							text="Create CPP Request"
							Icon={FilePlusCorner}
							iconPosition="left"
							iconSize={16}
							size="sm"
							variant="brand"
							onClick={() => navigate("/cpp/create")}
						/>
					) : undefined
				}
			></PageHeader>

			<CppListingTable
				showAllTab={isAdmin}
				showReportsTab={listing.canSeeReports}
				selectedFilter={listing.tab}
				onFilterChange={handleTabChange}
				search={listing.search}
				onSearchChange={listing.handleSearchChange}
				filters={listing.filters}
				onFiltersChange={listing.handleFiltersChange}
				onClearFilters={listing.handleClearFilters}
				sorting={listing.sorting}
				onSortingChange={listing.handleSortingChange}
				statusOptions={listing.statusOptions}
				rows={rowsForTable}
				isLoading={listing.isLoading}
				isFetching={listing.isFetching}
				isError={listing.isError}
				errorMessage={getApiErrorMessage(
					listing.error,
					"Unable to load CPP requests.",
				)}
				onRetry={() => void listing.refetch()}
				pageIndex={listing.pageIndex}
				pageSize={listing.pageSize}
				pageCount={listing.pageCount}
				onPageChange={listing.setPageIndex}
				onPageSizeChange={listing.handlePageSizeChange}
				onViewRow={handleViewRow}
				onEditRow={canCreate ? handleEditRow : undefined}
				currentUserId={user?.id}
			/>
		</PageSectionLayout>
	);
};

export default CppListingPage;
