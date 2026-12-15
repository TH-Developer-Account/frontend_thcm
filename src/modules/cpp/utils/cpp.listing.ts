// utils/cpp.listing.ts — options and defaults for the listing's filter dropdown.
import type { SortingState } from "@tanstack/react-table";

import type {
	FilterOption,
	FilterSection,
} from "../../../components/common/FilterDropdown";
import {
	CPP_CATEGORY_OPTIONS,
	CPP_PLANT_OPTIONS,
	type CppStatusOption,
} from "./cpp.constants";

export type CppListingFilters = {
	searchBy: string;
	/** "<server field>:<asc|desc>" */
	sort: string;
	statuses: string[];
	categories: string[];
	plants: string[];
	updatedFrom: string;
	updatedTo: string;
};

export const DEFAULT_CPP_SORT = "updated_at:desc";

export const DEFAULT_CPP_FILTERS: CppListingFilters = {
	searchBy: "all",
	sort: DEFAULT_CPP_SORT,
	statuses: [],
	categories: [],
	plants: [],
	updatedFrom: "",
	updatedTo: "",
};

const SEARCH_BY_OPTIONS: FilterOption[] = [
	{ value: "all", label: "All fields" },
	{ value: "referenceNumber", label: "Reference number" },
	{ value: "supplierName", label: "Supplier name" },
	{ value: "supplierCode", label: "Supplier code" },
];

export const CPP_SEARCH_PLACEHOLDERS: Record<string, string> = {
	all: "Search by reference number or supplier",
	referenceNumber: "Search by reference number",
	supplierName: "Search by supplier name",
	supplierCode: "Search by supplier code",
};

const SORT_OPTIONS: FilterOption[] = [
	{ value: "updated_at:desc", label: "Newest updated" },
	{ value: "updated_at:asc", label: "Oldest updated" },
	{ value: "referenceNumber:asc", label: "Reference ↑" },
	{ value: "referenceNumber:desc", label: "Reference ↓" },
	{ value: "category:asc", label: "Category A–Z" },
	{ value: "category:desc", label: "Category Z–A" },
	{ value: "plant:asc", label: "Plant A–Z" },
	{ value: "plant:desc", label: "Plant Z–A" },
];

/** Table column id -> server sort field. */
const SORT_FIELD_BY_COLUMN: Record<string, string> = {
	referenceNumber: "referenceNumber",
	category: "category",
	plant: "plant",
	updatedAt: "updated_at",
};

export const sortToTableState = (sort: string): SortingState => {
	const [field, order] = sort.split(":");
	const column = Object.keys(SORT_FIELD_BY_COLUMN).find(
		(key) => SORT_FIELD_BY_COLUMN[key] === field,
	);
	return column ? [{ id: column, desc: order === "desc" }] : [];
};

export const tableStateToSort = (
	next: SortingState,
	currentSort: string,
): string => {
	const picked = next[next.length - 1];
	if (!picked) {
		// A third header click "removes" the sort; flip the direction instead.
		const [field, order] = currentSort.split(":");
		return `${field}:${order === "desc" ? "asc" : "desc"}`;
	}
	const field = SORT_FIELD_BY_COLUMN[picked.id];
	return field ? `${field}:${picked.desc ? "desc" : "asc"}` : DEFAULT_CPP_SORT;
};

export const getCppFilterSections = (
	statusOptions: CppStatusOption[],
): FilterSection<CppListingFilters>[] => {
	const statuses = statusOptions.filter((option) => option.value !== "all");
	return [
		{
			type: "radio",
			key: "searchBy",
			label: "Search in",
			options: SEARCH_BY_OPTIONS,
		},
		{ type: "radio", key: "sort", label: "Sort by", options: SORT_OPTIONS },
		// Only the tabs that have statuses to filter get this section.
		...(statuses.length
			? [
					{
						type: "checkbox" as const,
						key: "statuses" as const,
						label: "Status",
						options: statuses,
					},
				]
			: []),
		{
			type: "checkbox",
			key: "categories",
			label: "Category",
			options: CPP_CATEGORY_OPTIONS,
			columns: 1,
		},
		{
			type: "checkbox",
			key: "plants",
			label: "Plant",
			options: CPP_PLANT_OPTIONS,
		},
		{
			type: "dateRange",
			label: "Last updated",
			fromKey: "updatedFrom",
			toKey: "updatedTo",
		},
	];
};
