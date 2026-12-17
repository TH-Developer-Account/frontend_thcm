import { useCallback, useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { OnChangeFn, SortingState } from "@tanstack/react-table";

import { cppApi } from "../api/cpp.api";
import { cppKeys } from "./useCppMutations";
// Shared hook today lives in the medical module; move it to src/hooks later.
import { useDebouncedValue } from "../../medicalReimbursment/hooks/useDebouncedValue";
import type { CppListingParams, CppListingTab } from "../types/cpp.types";
import { getCppStatusOptionsForTab } from "../utils/cpp.constants";
import {
	DEFAULT_CPP_FILTERS,
	sortToTableState,
	tableStateToSort,
	type CppListingFilters,
} from "../utils/cpp.listing";

const DEFAULT_PAGE_SIZE = 10;

const joined = (values: string[]) => values.join(",") || undefined;

export const useCppListing = ({
	initialTab = "myRequests",
}: { initialTab?: CppListingTab } = {}) => {
	const [tab, setTab] = useState<CppListingTab>(initialTab);
	const [search, setSearch] = useState("");
	const [filters, setFilters] =
		useState<CppListingFilters>(DEFAULT_CPP_FILTERS);
	const [pageIndex, setPageIndex] = useState(0);
	const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

	const debouncedSearch = useDebouncedValue(search.trim());

	const queryParams = useMemo<CppListingParams>(() => {
		const [sortBy, sortOrder] = filters.sort.split(":");
		return {
			tab,
			search: debouncedSearch || undefined,
			searchBy: filters.searchBy === "all" ? undefined : filters.searchBy,
			status: joined(filters.statuses),
			categories: joined(filters.categories),
			plants: joined(filters.plants),
			updatedFrom: filters.updatedFrom || undefined,
			updatedTo: filters.updatedTo || undefined,
			sortBy,
			sortOrder: sortOrder === "asc" ? "asc" : "desc",
			pageIndex,
			pageSize,
		};
	}, [debouncedSearch, filters, pageIndex, pageSize, tab]);

	const listingQuery = useQuery({
		queryKey: [...cppKeys.lists(), queryParams],
		queryFn: () => cppApi.list(queryParams),
		placeholderData: keepPreviousData,
		staleTime: 15_000,
		refetchOnWindowFocus: false,
		retry: 1,
	});

	const totalCount = listingQuery.data?.totalCount ?? 0;
	const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
	const rows = listingQuery.data?.rows ?? [];

	useEffect(() => {
		setPageIndex(0);
	}, [debouncedSearch]);

	useEffect(() => {
		const lastPageIndex = Math.max(0, pageCount - 1);
		if (!listingQuery.isFetching && pageIndex > lastPageIndex) {
			setPageIndex(lastPageIndex);
		}
	}, [listingQuery.isFetching, pageCount, pageIndex]);

	const statusOptions = useMemo(() => getCppStatusOptionsForTab(tab), [tab]);
	const sorting = useMemo(() => sortToTableState(filters.sort), [filters.sort]);

	const handleTabChange = useCallback(
		(nextTab: CppListingTab) => {
			if (nextTab === tab) return;
			setTab(nextTab);
			setSearch("");
			setFilters(DEFAULT_CPP_FILTERS);
			setPageIndex(0);
		},
		[tab],
	);

	const handleSearchChange = useCallback((next: string) => {
		setSearch(next.slice(0, 100));
	}, []);

	const handleFiltersChange = useCallback(
		(updated: Partial<CppListingFilters>) => {
			setFilters((current) => ({ ...current, ...updated }));
			setPageIndex(0);
		},
		[],
	);

	const handleClearFilters = useCallback(() => {
		setFilters(DEFAULT_CPP_FILTERS);
		setPageIndex(0);
	}, []);

	const handleSortingChange = useCallback<OnChangeFn<SortingState>>(
		(updater) => {
			setFilters((current) => {
				const previous = sortToTableState(current.sort);
				const next =
					typeof updater === "function" ? updater(previous) : updater;
				return { ...current, sort: tableStateToSort(next, current.sort) };
			});
			setPageIndex(0);
		},
		[],
	);

	const handlePageSizeChange = useCallback((next: number) => {
		setPageSize(next);
		setPageIndex(0);
	}, []);

	return {
		tab,
		search,
		filters,
		sorting,
		statusOptions,
		pageIndex,
		pageSize,
		pageCount,
		totalCount,
		rows,
		/** The first response has arrived, so canSeeReports is known. */
		hasLoaded: listingQuery.data !== undefined,
		canSeeReports: listingQuery.data?.canSeeReports ?? false,
		isLoading: listingQuery.isLoading,
		isFetching: listingQuery.isFetching,
		isError: listingQuery.isError,
		error: listingQuery.error,
		refetch: listingQuery.refetch,
		handleTabChange,
		handleSearchChange,
		handleFiltersChange,
		handleClearFilters,
		handleSortingChange,
		handlePageSizeChange,
		setPageIndex,
	};
};
