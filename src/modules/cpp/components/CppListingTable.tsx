import { useMemo } from "react";
import type { OnChangeFn, SortingState } from "@tanstack/react-table";

import Card from "../../../components/common/Card";
import Button from "../../../components/common/Button";
import { Alert } from "../../../components/common/Alert";
import { FilterDropdown } from "../../../components/common/FilterDropdown";
import { SearchInput } from "../../../components/forms/SearchInput";
import { FilterTabs } from "../../../components/ui/FilterTabs";
import DataTable from "../../../components/ui/tables/DataTable/DataTable";
import DataTableSkeleton from "../../../components/ui/tables/Skeletons/DataTableSkeleton";

import type { CppListingRow, CppListingTab } from "../types/cpp.types";
import {
	CPP_EMPTY_DESCRIPTIONS,
	CPP_LISTING_FILTER_TABS,
	type CppStatusOption,
} from "../utils/cpp.constants";
import {
	CPP_SEARCH_PLACEHOLDERS,
	DEFAULT_CPP_FILTERS,
	getCppFilterSections,
	type CppListingFilters,
} from "../utils/cpp.listing";
import { getCppListingColumns } from "../utils/cpp.columns";
import { useCppRowPdf } from "../hooks/useCppExport";

interface CppListingTableProps {
	selectedFilter: CppListingTab;
	onFilterChange: (value: CppListingTab) => void;
	search: string;
	onSearchChange: (value: string) => void;
	filters: CppListingFilters;
	onFiltersChange: (updated: Partial<CppListingFilters>) => void;
	onClearFilters: () => void;
	sorting: SortingState;
	onSortingChange: OnChangeFn<SortingState>;
	statusOptions: CppStatusOption[];
	rows: CppListingRow[];
	isLoading?: boolean;
	isFetching?: boolean;
	isError?: boolean;
	errorMessage?: string;
	onRetry?: () => void;
	pageIndex: number;
	pageSize: number;
	pageCount: number;
	onPageChange: (pageIndex: number) => void;
	onPageSizeChange: (pageSize: number) => void;
	onViewRow: (row: CppListingRow) => void;
	onEditRow?: (row: CppListingRow) => void;
	currentUserId?: string;
	/** CPP admins only. */
	showAllTab?: boolean;
	/** Reports tab: only for users with wider report access. */
	showReportsTab?: boolean;
	/** Reports page: no filter tabs, just the heading. */
	hideTabs?: boolean;
	heading?: string;
}

const SKELETON_ROW_COUNT = 8;

export default function CppListingTable({
	selectedFilter,
	onFilterChange,
	search,
	onSearchChange,
	filters,
	onFiltersChange,
	onClearFilters,
	sorting,
	onSortingChange,
	statusOptions,
	rows,
	isLoading = false,
	isFetching = false,
	isError = false,
	errorMessage,
	onRetry,
	pageIndex,
	pageSize,
	pageCount,
	onPageChange,
	onPageSizeChange,
	onViewRow,
	onEditRow,
	currentUserId,
	showAllTab = false,
	showReportsTab = false,
	hideTabs = false,
	heading = "",
}: CppListingTableProps) {
	// Download the approval PDF straight from the row menu.
	const { downloadPdf, pdfBusyId } = useCppRowPdf();

	const columns = useMemo(
		() =>
			getCppListingColumns({
				onView: onViewRow,
				onEdit: onEditRow,
				onDownloadPdf: downloadPdf,
				pdfBusyId,
				tab: selectedFilter,
				currentUserId,
			}),
		[
			onViewRow,
			onEditRow,
			downloadPdf,
			pdfBusyId,
			selectedFilter,
			currentUserId,
		],
	);

	const filterTabs = useMemo(
		() =>
			CPP_LISTING_FILTER_TABS.filter(
				(item) =>
					(item.value !== "all" || showAllTab) &&
					(item.value !== "reports" || showReportsTab),
			),
		[showAllTab, showReportsTab],
	);

	// Status, category, plant, date range, search-in and sort all live in the
	// one dropdown; the status section only appears on tabs that have statuses.
	const filterSections = useMemo(
		() => getCppFilterSections(statusOptions),
		[statusOptions],
	);

	const hasActiveFilters =
		search.trim().length > 0 ||
		filters.searchBy !== DEFAULT_CPP_FILTERS.searchBy ||
		filters.statuses.length > 0 ||
		filters.categories.length > 0 ||
		filters.plants.length > 0 ||
		filters.updatedFrom !== "" ||
		filters.updatedTo !== "";

	return (
		<Card
			className="cpp-listing-card"
			title={
				hideTabs ? (
					<h2 className="text-base font-semibold text-slate-900">{heading}</h2>
				) : (
					<FilterTabs
						id="cpp-listing-filter-tabs"
						ariaLabel="Filter CPP requests"
						items={filterTabs}
						value={selectedFilter}
						onChange={onFilterChange}
						className="border-b-none px-0 py-0"
						variant="underline"
					/>
				)
			}
			headerClassName="border-none pb-3"
			actions={
				<div className="flex flex-row gap-4">
					<SearchInput
						value={search}
						onChange={onSearchChange}
						placeholder={
							CPP_SEARCH_PLACEHOLDERS[filters.searchBy] ??
							CPP_SEARCH_PLACEHOLDERS.all
						}
					/>

					<FilterDropdown<CppListingFilters>
						filters={filters}
						sections={filterSections}
						onChange={onFiltersChange}
						onClearAll={onClearFilters}
						title="Filter CPP requests"
						ariaLabel="Filter CPP requests"
					/>
				</div>
			}
		>
			<section
				aria-labelledby="cpp-listing-filter-tabs"
				aria-busy={isLoading || isFetching}
			>
				{isLoading ? (
					<DataTableSkeleton
						rows={SKELETON_ROW_COUNT}
						columns={columns.length}
						showPagination
					/>
				) : isError ? (
					<div className="flex flex-col items-start gap-3 p-4">
						<Alert
							type="banner"
							variant="error"
							title="Unable to load CPP requests"
							description={errorMessage ?? "Please try again."}
						/>
						{onRetry ? (
							<Button
								type="button"
								text="Retry"
								size="sm"
								appearance="standard"
								variant="outline"
								onClick={onRetry}
							/>
						) : null}
					</div>
				) : (
					<DataTable<CppListingRow>
						data={rows}
						columns={columns}
						loading={false}
						sorting={sorting}
						onSortingChange={onSortingChange}
						manualSorting
						manualPagination
						pageIndex={pageIndex}
						pageSize={pageSize}
						pageCount={pageCount}
						onPageChange={onPageChange}
						onPageSizeChange={onPageSizeChange}
						scrollTargetId={`cpp-${selectedFilter}-table-scroll`}
						emptyTitle="No CPP requests found"
						emptyDescription={
							hasActiveFilters
								? "No CPP requests match your search or filters."
								: CPP_EMPTY_DESCRIPTIONS[selectedFilter]
						}
					/>
				)}

				{isFetching && !isLoading ? (
					<span className="sr-only" role="status" aria-live="polite">
						Refreshing CPP requests
					</span>
				) : null}
			</section>
		</Card>
	);
}
