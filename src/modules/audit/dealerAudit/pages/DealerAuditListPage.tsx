// modules/audit/dealerAudit/pages/DealerAuditListPage.tsx
//
// Audit listing for every role. What the server returns is already scoped to
// the user (dealer: own audits; reviewer: assigned audits), so the page only
// decides which columns the role may see.

import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import Button from "../../../../components/common/Button";
import { SearchInput } from "../../../../components/forms/SearchInput";
import { Alert } from "../../../../components/common/Alert";
import DataTable from "../../../../components/ui/tables/DataTable/DataTable";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { dealerAuditContent as content } from "../content/dealer-audit.content.ts";
import { formatPercent } from "../../shared/execution/audit-execution.format.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import {
	formatPeriodLabel,
	getSelectableYears,
} from "../utils/dealer-audit.sla.ts";
import {
	AUDIT_STATUS_FILTER_ORDER,
	getAuditStatusLabel,
} from "../utils/dealer-audit.status.ts";
import type {
	DealerAuditListItem,
	DealerAuditQuarter,
} from "../types/dealer-audit.types.ts";
import { AuditDueLabel } from "../components/AuditStatusBadge";
import AuditStatusBadge from "../components/AuditStatusBadge";
import { useDealerAuditList } from "../hooks/useDealerAudits";
import { useDealerAuditSession } from "../hooks/useDealerAuditAccess";
import { useDealerAuditListParams } from "../hooks/useDealerAuditListParams";
import Card from "../../../../components/common/Card";
import FilterDropdown, {
	type FilterSection,
} from "../../../../components/common/FilterDropdown";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { adminLoadContent } from "../content/admin-load.content.ts";
import type {
	CycleSortKey,
	CycleStatusFilter,
} from "../components/AuditCycleList";

const AuditCycleList = lazy(() => import("../components/AuditCycleList"));

type ListView = "cycles" | "audits";

const text = content.ui.list;
const cycleText = adminLoadContent.cycles;
const ALL_VALUE = "";

const QUARTERS: readonly DealerAuditQuarter[] = [1, 2, 3];

interface FilterOption {
	value: string;
	label: string;
}

const CYCLE_STATUS_OPTIONS: { value: CycleStatusFilter; label: string }[] = [
	{ value: "ALL", label: cycleText.statusAll },
	{ value: "ACTIVE", label: cycleText.statusActive },
	{ value: "CLOSED", label: cycleText.statusClosed },
];

const CYCLE_SORT_OPTIONS: { value: CycleSortKey; label: string }[] = [
	{ value: "due", label: cycleText.sort.due },
	{ value: "dealers", label: cycleText.sort.dealers },
	{ value: "name", label: cycleText.sort.name },
];

type CycleFilters = { status: CycleStatusFilter; sort: CycleSortKey };

// Status and sort live in one filter panel next to the search.
const CYCLE_FILTER_SECTIONS: FilterSection<CycleFilters>[] = [
	{
		type: "radio",
		key: "status",
		label: cycleText.statusLabel,
		options: CYCLE_STATUS_OPTIONS,
		columns: 1,
	},
	{
		type: "radio",
		key: "sort",
		label: cycleText.sortLabel,
		options: CYCLE_SORT_OPTIONS,
		columns: 1,
	},
];

type AuditFilters = { status: string; year: string; quarter: string };

const getScoreLabel = (audit: DealerAuditListItem): string => {
	const score = audit.finalScore ?? audit.selfScore;
	if (score === null) return "—";
	const percent = audit.maxScore > 0 ? (score / audit.maxScore) * 100 : 0;
	return `${score}/${audit.maxScore} (${formatPercent(Math.round(percent * 10) / 10)})`;
};

type ListSortField = "dueAt" | "updatedAt" | "dealerName" | "status";

const toSortField = (id: string | undefined): ListSortField | null => {
	switch (id) {
		case "dueAt":
		case "updatedAt":
		case "dealerName":
		case "status":
			return id;
		default:
			return null;
	}
};

export default function DealerAuditListPage() {
	const navigate = useNavigate();
	const { permissions } = useDealerAuditSession();
	const params = useDealerAuditListParams();
	const audits = useDealerAuditList(params.listParams);
	// Admins and audit managers land on the cycle view; the dealer audits view
	// below it is the same listing every other role gets.
	const canSeeCycles = permissions.canViewAllAudits;
	const [view, setView] = useState<ListView>("cycles");
	const activeView: ListView = canSeeCycles ? view : "audits";

	// Cycle view controls. The page owns them so the search and sort sit in the
	// card header, and the body only renders the rows.
	const [cycleQuery, setCycleQuery] = useState("");
	const [cycleStatus, setCycleStatus] = useState<CycleStatusFilter>("ALL");
	const [cycleSort, setCycleSort] = useState<CycleSortKey>("due");
	const [cycleTableSorting, setCycleTableSorting] = useState<SortingState>([]);

	const handleCycleFilterChange = (updated: Partial<CycleFilters>) => {
		if (updated.status !== undefined) setCycleStatus(updated.status);
		if (updated.sort !== undefined) {
			setCycleSort(updated.sort);
			setCycleTableSorting([]);
		}
	};
	const clearCycleFilters = () => {
		setCycleStatus("ALL");
		setCycleSort("due");
		setCycleTableSorting([]);
	};
	const cycleActiveFilterCount =
		(cycleStatus !== "ALL" ? 1 : 0) + (cycleSort !== "due" ? 1 : 0);

	const statusOptions = useMemo<FilterOption[]>(
		() => [
			{ value: ALL_VALUE, label: text.allStatuses },
			...AUDIT_STATUS_FILTER_ORDER.map((status) => ({
				value: status,
				label: getAuditStatusLabel(status),
			})),
		],
		[],
	);
	const yearOptions = useMemo<FilterOption[]>(
		() => [
			{ value: ALL_VALUE, label: text.allYears },
			...getSelectableYears().map((year) => ({
				value: String(year),
				label: formatPeriodLabel({ type: "YEARLY", year, quarter: null }),
			})),
		],
		[],
	);
	const quarterOptions = useMemo<FilterOption[]>(
		() => [
			{ value: ALL_VALUE, label: text.allQuarters },
			...QUARTERS.map((quarter) => ({
				value: String(quarter),
				label: text.quarters[quarter],
			})),
		],
		[],
	);

	// Status, year and quarter share one filter panel, like the cycle view.
	const auditFilters: AuditFilters = {
		status: params.status ?? ALL_VALUE,
		year: params.year === null ? ALL_VALUE : String(params.year),
		quarter: params.quarter === null ? ALL_VALUE : String(params.quarter),
	};
	const auditFilterSections = useMemo<FilterSection<AuditFilters>[]>(
		() => [
			{
				type: "radio",
				key: "status",
				label: text.filters.status,
				options: statusOptions,
				columns: 2,
			},
			{
				type: "radio",
				key: "year",
				label: text.filters.year,
				options: yearOptions,
				columns: 1,
			},
			{
				type: "radio",
				key: "quarter",
				label: text.filters.quarter,
				options: quarterOptions,
				columns: 1,
			},
		],
		[statusOptions, yearOptions, quarterOptions],
	);
	const handleAuditFilterChange = (updated: Partial<AuditFilters>) => {
		if (updated.status !== undefined) {
			params.setStatus(
				AUDIT_STATUS_FILTER_ORDER.find((status) => status === updated.status) ??
					null,
			);
		}
		if (updated.year !== undefined) {
			params.setYear(updated.year ? Number(updated.year) : null);
		}
		if (updated.quarter !== undefined) {
			params.setQuarter(
				QUARTERS.find((quarter) => String(quarter) === updated.quarter) ?? null,
			);
		}
	};
	const clearAuditFilters = () => {
		params.setStatus(null);
		params.setYear(null);
		params.setQuarter(null);
	};
	const auditActiveFilterCount =
		(params.status !== null ? 1 : 0) +
		(params.year !== null ? 1 : 0) +
		(params.quarter !== null ? 1 : 0);

	const showWorkflowColumns = permissions.canViewWorkflow;

	const columns = useMemo<ColumnDef<DealerAuditListItem>[]>(() => {
		const base: ColumnDef<DealerAuditListItem>[] = [
			{
				id: "auditNumber",
				header: text.columns.audit,
				enableSorting: false,
				cell: ({ row }) => (
					<Link
						to={DEALER_AUDIT_ROUTES.audits.detail(row.original.id)}
						className="font-medium text-(--color-brand) hover:underline"
						onClick={(event) => event.stopPropagation()}
					>
						{row.original.auditNumber}
					</Link>
				),
			},
			{
				id: "dealerName",
				header: text.columns.dealer,
				cell: ({ row }) => (
					<div className="min-w-0">
						<p className="truncate font-medium">{row.original.dealerName}</p>
						<p className="truncate text-xs text-slate-500">
							{[row.original.dealerCode, row.original.location]
								.filter(Boolean)
								.join(" · ")}
						</p>
					</div>
				),
			},
			{
				id: "period",
				header: text.columns.period,
				enableSorting: false,
				cell: ({ row }) => formatPeriodLabel(row.original.period),
			},
			{
				id: "status",
				header: text.columns.status,
				cell: ({ row }) => <AuditStatusBadge status={row.original.status} />,
			},
			{
				id: "dueAt",
				header: text.columns.due,
				cell: ({ row }) => (
					<AuditDueLabel
						status={row.original.status}
						dueAt={row.original.dueAt}
					/>
				),
			},
			{
				id: "progress",
				header: text.columns.progress,
				enableSorting: false,
				cell: ({ row }) =>
					`${row.original.completedItems}/${row.original.totalItems}`,
			},
			{
				id: "score",
				header: text.columns.score,
				enableSorting: false,
				cell: ({ row }) => getScoreLabel(row.original),
			},
		];
		if (showWorkflowColumns) {
			base.splice(3, 0, {
				id: "reviewer",
				header: text.columns.reviewer,
				enableSorting: false,
				cell: ({ row }) => row.original.assignedReviewer?.name ?? "—",
			});
		}
		return base;
	}, [showWorkflowColumns]);

	const sorting = [
		{
			id: params.listParams.sortBy,
			desc: params.listParams.sortOrder === "desc",
		},
	];

	// Same tabs in both views. Shown only to roles that can see cycles.
	const viewTabs = canSeeCycles ? (
		<FilterTabs<ListView>
			ariaLabel={adminLoadContent.cycles.tabs.ariaLabel}
			value={view}
			onChange={setView}
			items={[
				{
					value: "cycles",
					label: adminLoadContent.cycles.tabs.cycles,
				},
				{
					value: "audits",
					label: adminLoadContent.cycles.tabs.audits,
				},
			]}
			className="px-0 pt-1"
		/>
	) : null;

	/** Search, filter and create sit together in the card's action area. */
	const renderHeaderActions = (
		search: {
			value: string;
			onChange: (value: string) => void;
			placeholder: string;
		},
		filter: ReactNode,
		route: string,
	) => (
		<div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
			<SearchInput
				value={search.value}
				onChange={search.onChange}
				placeholder={search.placeholder}
				containerClassName="min-w-0 flex-1 sm:w-64 sm:flex-none"
			/>
			{filter}
			{createButton(route)}
		</div>
	);

	const createButton = (route: string) =>
		permissions.canCreateAudit ? (
			<Button
				type="button"
				text={text.create}
				Icon={Plus}
				appearance="standard"
				variant="brand"
				onClick={() => navigate(route)}
			/>
		) : null;

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				headerText={text.title}
				subtitleText={text.subtitle}
			></PageHeader>

			{activeView === "cycles" ? (
				<Card
					variant="outlined"
					padding="default"
					title={viewTabs}
					actions={renderHeaderActions(
						{
							value: cycleQuery,
							onChange: setCycleQuery,
							placeholder: cycleText.searchPlaceholder,
						},
						<FilterDropdown<CycleFilters>
							filters={{ status: cycleStatus, sort: cycleSort }}
							sections={CYCLE_FILTER_SECTIONS}
							activeFilterCount={cycleActiveFilterCount}
							onChange={handleCycleFilterChange}
							onClearAll={clearCycleFilters}
						/>,
						DEALER_AUDIT_ROUTES.cycles.create,
					)}
				>
					<Suspense
						fallback={
							<p
								role="status"
								className="py-6 text-center text-sm text-fg-secondary"
							>
								{adminLoadContent.cards.loading}
							</p>
						}
					>
						<AuditCycleList
							query={cycleQuery}
							status={cycleStatus}
							sort={cycleSort}
							tableSorting={cycleTableSorting}
							onTableSortingChange={setCycleTableSorting}
						/>
					</Suspense>
				</Card>
			) : (
				<Card
					title={viewTabs}
					actions={renderHeaderActions(
						{
							value: params.searchInput,
							onChange: params.setSearchInput,
							placeholder: text.searchPlaceholder,
						},
						<FilterDropdown<AuditFilters>
							filters={auditFilters}
							sections={auditFilterSections}
							activeFilterCount={auditActiveFilterCount}
							onChange={handleAuditFilterChange}
							onClearAll={clearAuditFilters}
						/>,
						DEALER_AUDIT_ROUTES.audits.create,
					)}
				>
					<div className="audit-stack">
						{params.hasActiveFilters ? (
							<div>
								<Button
									type="button"
									text={text.clearFilters}
									appearance="standard"
									variant="outline"
									size="sm"
									onClick={params.clearFilters}
								/>
							</div>
						) : null}

						{audits.isError ? (
							<Alert
								variant="error"
								type="banner"
								title={text.errorTitle}
								description={audits.errorMessage ?? undefined}
								primaryAction={{
									label: text.retry,
									onClick: () => void audits.refetch(),
								}}
							/>
						) : null}

						{/* Desktop / tablet: table */}
						<div className="hidden md:block">
							<DataTable<DealerAuditListItem>
								data={audits.items}
								columns={columns}
								loading={audits.isLoading}
								manualPagination
								manualSorting
								pageIndex={params.listParams.page - 1}
								pageSize={params.listParams.pageSize}
								pageCount={audits.totalPages}
								onPageChange={params.setPageIndex}
								onPageSizeChange={params.setPageSize}
								sorting={sorting}
								onSortingChange={(updater) => {
									const next =
										typeof updater === "function" ? updater(sorting) : updater;
									const [first] = next;
									const field = toSortField(first?.id);
									if (!first || !field) {
										params.setSort("updatedAt", "desc");
										return;
									}
									params.setSort(field, first.desc ? "desc" : "asc");
								}}
								getRowId={(row) => row.id}
								emptyTitle={text.emptyTitle}
								emptyDescription={text.emptyDescription}
								ariaLabel={text.tableLabel}
								minWidth="lg"
							/>
						</div>

						{/* Mobile: compact cards */}
						<ul className="space-y-2 md:hidden" aria-label={text.tableLabel}>
							{audits.isLoading ? (
								<li className="text-sm text-slate-600" role="status">
									{text.loading}
								</li>
							) : audits.items.length === 0 ? (
								<li className="rounded-lg border border-dashed border-(--color-border-default) p-4 text-center text-sm text-slate-600">
									<p className="font-medium">{text.emptyTitle}</p>
									<p>{text.emptyDescription}</p>
								</li>
							) : (
								audits.items.map((audit) => (
									<li key={audit.id}>
										<Link
											to={DEALER_AUDIT_ROUTES.audits.detail(audit.id)}
											className="block rounded-lg border border-(--color-border-default) p-3 focus-visible:outline-2"
										>
											<div className="flex items-start justify-between gap-2">
												<div className="min-w-0">
													<p className="truncate text-sm font-semibold">
														{audit.dealerName}
													</p>
													<p className="truncate text-xs text-slate-500">
														{audit.auditNumber} ·{" "}
														{formatPeriodLabel(audit.period)}
													</p>
												</div>
												<AuditStatusBadge status={audit.status} />
											</div>
											<div className="mt-2 flex items-center justify-between gap-2 text-xs">
												<AuditDueLabel
													status={audit.status}
													dueAt={audit.dueAt}
												/>
												<span className="tabular-nums text-slate-600">
													{audit.completedItems}/{audit.totalItems} ·{" "}
													{getScoreLabel(audit)}
												</span>
											</div>
										</Link>
									</li>
								))
							)}
						</ul>
						{audits.items.length > 0 ? (
							<p className="text-xs text-slate-500 md:hidden">
								{text.page} {params.listParams.page} /{" "}
								{Math.max(1, audits.totalPages)}
							</p>
						) : null}
					</div>
				</Card>
			)}
		</PageSectionLayout>
	);
}
