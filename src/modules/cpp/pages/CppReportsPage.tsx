// pages/CppReportsPage.tsx — Reports: every CPP request the user may read, with search, sort and
// filters (status, category, plant, updated date). Admins see every submitted request; everyone
// else sees their own requests, the requests they approve, and what their seat lets them read.
// The rows and their filters are the same listing the CPP listing uses (tab "reports").
import { useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";

import CppListingTable from "../components/CppListingTable";
import { useCppListing } from "../hooks/useCppListing";
import { toCppListingRow } from "../helpers/cpp.mapper";
import { getCppRowRoute } from "../utils/cpp.columns";
import type { CppListingRow } from "../types/cpp.types";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import { PageHeader } from "../../../components/ui/PageHeader";
import { useAuth } from "../../../context/Auth/AuthContext";
import { getApiErrorMessage } from "../../../utils/apiError.helper";

const noop = () => undefined;

const CppReportsPage = () => {
	const navigate = useNavigate();
	const { user } = useAuth();
	const listing = useCppListing({ initialTab: "reports" });

	const rowsForTable = useMemo(
		() => listing.rows.map(toCppListingRow),
		[listing.rows],
	);

	const handleViewRow = useCallback(
		(row: CppListingRow) => navigate(getCppRowRoute(row)),
		[navigate],
	);

	return (
		<PageSectionLayout>
			<PageHeader
				headerText="CPP Reports"
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "CPP reports location",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{
							label: "Contract & Price Panel Committe",
							href: "/cpp/listing",
						},
						{ label: "Reports" },
					],
					separator: "›",
				}}
			></PageHeader>

			<CppListingTable
				hideTabs
				heading="All requests you can read"
				showAllTab={false}
				selectedFilter="reports"
				onFilterChange={noop}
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
					"Unable to load CPP reports.",
				)}
				onRetry={() => void listing.refetch()}
				pageIndex={listing.pageIndex}
				pageSize={listing.pageSize}
				pageCount={listing.pageCount}
				onPageChange={listing.setPageIndex}
				onPageSizeChange={listing.handlePageSizeChange}
				onViewRow={handleViewRow}
				currentUserId={user?.id}
			/>
		</PageSectionLayout>
	);
};

export default CppReportsPage;
