// modules/audit/dealerAudit/pages/DealerTrackerPage.tsx
//
// Audit tracker by dealer: each dealer with the audit assigned, the reviewer
// and where the audit stands. All / HO / BO toggle, search, zone, "show" and
// reviewer filters, and sortable columns. Computed in the browser from the same
// audit list the dashboard uses. ?focus=PAST_DUE (or any stage) pre-selects
// the "Show" filter, which is how the dashboard's past-due card links here.

import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { Building2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { SearchInput } from "../../../../components/forms/SearchInput";
import FilterDropdown, {
	type FilterSection,
} from "../../../../components/common/FilterDropdown";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { CardEmpty } from "../../../../components/ui/CardSkeleton";
import { PageHeader } from "../../../../components/ui/PageHeader";
import DataTable from "../../../../components/ui/tables/DataTable/DataTable";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import {
	AuditMiniList,
	FOCUS_ORDER,
	FOCUS_OPTIONS,
	StagePill,
} from "../components/AdminLoadCards";
import { officeTypeText } from "../components/AuditLoadTables";
import { AuditDueLabel } from "../components/AuditStatusBadge";
import { adminLoadContent as L } from "../content/admin-load.content.ts";
import {
	adminDashboardContent,
	formatDashboardText as format,
} from "../content/admin-dashboard.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { useAdminDashboardAudits } from "../hooks/useAdminDashboardAudits";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import {
	ALL_ZONES,
	NO_ZONE,
	compareDueAt,
	countByOffice,
	filterDealerRowsByOffice,
	filterLoadAudits,
	flattenDealerRows,
	getDealerLoadZones,
	getZoneNames,
	hasUnzonedAudits,
	sortDealerRowsByUrgency,
	type AuditFocus,
	type DealerLoadRow,
	type OfficeFilter,
} from "../utils/dashboard-load.logic.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";

const T = L.dealerTracker;
const DASH = adminDashboardContent.common.dash;
const ALL_REVIEWERS = "";

type SortKey = "urgency" | "name" | "due";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
	{ value: "urgency", label: T.sort.urgency },
	{ value: "name", label: T.sort.name },
	{ value: "due", label: T.sort.due },
];

type DealerFilters = {
	zone: string;
	focus: AuditFocus;
	reviewer: string;
	sort: SortKey;
};

const toFocus = (value: string | null): AuditFocus =>
	FOCUS_ORDER.find((focus) => focus === value) ?? "ALL";

const NAME_BUTTON =
	"min-w-0 max-w-full break-words text-left font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

export default function DealerTrackerPage() {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const audits = useAdminDashboardAudits();

	const [query, setQuery] = useState("");
	const [office, setOffice] = useState<OfficeFilter>("ALL");
	const [zone, setZone] = useState<string>(ALL_ZONES);
	const [focus, setFocus] = useState<AuditFocus>(() =>
		toFocus(searchParams.get("focus")),
	);
	const [reviewer, setReviewer] = useState<string>(ALL_REVIEWERS);
	const [sort, setSort] = useState<SortKey>("urgency");
	const [tableSorting, setTableSorting] = useState<SortingState>([]);

	const openAudit = (audit: DealerAuditListItem): void => {
		void navigate(DEALER_AUDIT_ROUTES.audits.detail(audit.id));
	};

	// Rows before the office toggle, so its counts stay stable while toggling.
	const baseRows = useMemo(() => {
		const now = new Date();
		const filtered = filterLoadAudits(
			audits.items,
			{ query, zone, focus },
			now,
		).filter(
			(audit) =>
				reviewer === ALL_REVIEWERS || audit.assignedReviewer?.id === reviewer,
		);
		return flattenDealerRows(getDealerLoadZones(filtered, now));
	}, [audits.items, query, zone, focus, reviewer]);

	const counts = useMemo(() => countByOffice(baseRows), [baseRows]);

	const officeItems = (["ALL", "HEAD_OFFICE", "BRANCH_OFFICE"] as const).map(
		(key) => ({
			value: key,
			label: L.cards.office[key],
			count: counts[key],
			badgeVariant: office === key ? ("brand" as const) : ("neutral" as const),
		}),
	);

	const rows = useMemo(() => {
		const byOffice = filterDealerRowsByOffice(baseRows, office);
		if (sort === "name") {
			return [...byOffice].sort((a, b) =>
				a.dealerName.localeCompare(b.dealerName),
			);
		}
		if (sort === "due") {
			return [...byOffice].sort(
				(a, b) =>
					compareDueAt(a.primary, b.primary) ||
					a.dealerName.localeCompare(b.dealerName),
			);
		}
		return sortDealerRowsByUrgency(byOffice);
	}, [baseRows, office, sort]);

	const zoneOptions = useMemo(
		() => [
			{ value: ALL_ZONES, label: L.filters.zoneAll },
			...getZoneNames(audits.items).map((name) => ({
				value: name,
				label: name,
			})),
			...(hasUnzonedAudits(audits.items)
				? [{ value: NO_ZONE, label: L.filters.zoneNone }]
				: []),
		],
		[audits.items],
	);

	const reviewerOptions = useMemo(() => {
		const seen = new Map<string, string>();
		for (const audit of audits.items) {
			if (audit.assignedReviewer) {
				seen.set(audit.assignedReviewer.id, audit.assignedReviewer.name);
			}
		}
		return [
			{ value: ALL_REVIEWERS, label: T.reviewerAll },
			...[...seen.entries()]
				.sort((a, b) => a[1].localeCompare(b[1]))
				.map(([value, label]) => ({ value, label })),
		];
	}, [audits.items]);

	// Zone, show, reviewer and sort live in one filter panel next to the search.
	const filterSections = useMemo<FilterSection<DealerFilters>[]>(
		() => [
			{
				type: "radio",
				key: "zone",
				label: L.filters.zoneLabel,
				options: zoneOptions,
				columns: 1,
			},
			{
				type: "radio",
				key: "focus",
				label: L.filters.focusLabel,
				options: FOCUS_OPTIONS,
				columns: 1,
			},
			{
				type: "radio",
				key: "reviewer",
				label: T.reviewerLabel,
				options: reviewerOptions,
				columns: 1,
			},
			{
				type: "radio",
				key: "sort",
				label: T.sortLabel,
				options: SORT_OPTIONS,
				columns: 1,
			},
		],
		[zoneOptions, reviewerOptions],
	);
	const handleFilterChange = (updated: Partial<DealerFilters>): void => {
		if (updated.zone !== undefined) setZone(updated.zone);
		if (updated.focus !== undefined) setFocus(updated.focus);
		if (updated.reviewer !== undefined) setReviewer(updated.reviewer);
		if (updated.sort !== undefined) {
			setSort(updated.sort);
			setTableSorting([]);
		}
	};
	const clearFilterPanel = (): void => {
		setZone(ALL_ZONES);
		setFocus("ALL");
		setReviewer(ALL_REVIEWERS);
		setSort("urgency");
		setTableSorting([]);
	};
	const activeFilterCount =
		(zone !== ALL_ZONES ? 1 : 0) +
		(focus !== "ALL" ? 1 : 0) +
		(reviewer !== ALL_REVIEWERS ? 1 : 0) +
		(sort !== "urgency" ? 1 : 0);

	const hasFilters =
		query.trim() !== "" ||
		office !== "ALL" ||
		zone !== ALL_ZONES ||
		focus !== "ALL" ||
		reviewer !== ALL_REVIEWERS;
	const clearFilters = (): void => {
		setQuery("");
		setOffice("ALL");
		setZone(ALL_ZONES);
		setFocus("ALL");
		setReviewer(ALL_REVIEWERS);
	};

	const columns = useMemo<ColumnDef<DealerLoadRow>[]>(
		() => [
			{
				id: "dealer",
				header: T.columns.dealer,
				accessorFn: (row) => row.dealerName.toLowerCase(),
				cell: ({ row }) => (
					<div className="min-w-0">
						<button
							type="button"
							className={NAME_BUTTON}
							onClick={() => openAudit(row.original.primary)}
						>
							{row.original.dealerName}
						</button>
						<span className="block truncate text-xs text-fg-muted">
							{[row.original.dealerCode, row.original.location]
								.filter(Boolean)
								.join(" · ")}
						</span>
					</div>
				),
			},
			{
				id: "office",
				header: T.columns.office,
				accessorFn: (row) => row.facilityType ?? "",
				cell: ({ row }) => officeTypeText(row.original.facilityType),
			},
			{
				id: "zone",
				header: T.columns.zone,
				accessorFn: (row) => row.zone ?? "",
				cell: ({ row }) => row.original.zone ?? DASH,
			},
			{
				id: "audit",
				header: T.columns.audit,
				enableSorting: false,
				cell: ({ row }) => (
					<div className="min-w-0">
						<span className="block truncate text-sm text-fg">
							{row.original.primary.auditNumber}
						</span>
						<span className="block truncate text-xs text-fg-muted">
							{formatPeriodLabel(row.original.primary.period)}
							{row.original.audits.length > 1
								? ` · ${format(T.auditsExtra, {
										count: row.original.audits.length - 1,
									})}`
								: ""}
						</span>
					</div>
				),
			},
			{
				id: "reviewer",
				header: T.columns.reviewer,
				accessorFn: (row) => row.primary.assignedReviewer?.name ?? "",
				cell: ({ row }) => row.original.primary.assignedReviewer?.name ?? DASH,
			},
			{
				id: "stage",
				header: T.columns.stage,
				accessorFn: (row) => row.primary.status,
				cell: ({ row }) => <StagePill status={row.original.primary.status} />,
			},
			{
				id: "due",
				header: T.columns.due,
				accessorFn: (row) => row.primary.dueAt ?? "9999",
				cell: ({ row }) => (
					<AuditDueLabel
						status={row.original.primary.status}
						dueAt={row.original.primary.dueAt}
					/>
				),
			},
		],
		// openAudit only calls navigate, which is stable.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[],
	);

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Audit tracker",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: T.back, href: DEALER_AUDIT_ROUTES.dashboard },
						{ label: T.title },
					],
					separator: "›",
				}}
				headerText={T.title}
				subtitleText={T.subtitle}
			/>

			<Card
				variant="outlined"
				padding="default"
				title={
					<FilterTabs<OfficeFilter>
						ariaLabel={L.cards.office.ariaLabel}
						variant="soft"
						value={office}
						onChange={setOffice}
						items={officeItems}
						className="border-b-0 mb-0"
					/>
				}
				actions={
					<div className="flex w-full items-center gap-2">
						<SearchInput
							value={query}
							onChange={setQuery}
							placeholder={T.searchPlaceholder}
							containerClassName="min-w-[14rem]"
						/>
						<FilterDropdown<DealerFilters>
							filters={{ zone, focus, reviewer, sort }}
							sections={filterSections}
							activeFilterCount={activeFilterCount}
							onChange={handleFilterChange}
							onClearAll={clearFilterPanel}
						/>
						{hasFilters ? (
							<Button
								type="button"
								text={T.clear}
								appearance="standard"
								variant="outline"
								size="sm"
								onClick={clearFilters}
							/>
						) : null}
					</div>
				}
				headerClassName="pb-0"
			>
				<div className="flex flex-col gap-3">
					{!audits.isLoading ? (
						<p className="text-sm text-fg-secondary" aria-live="polite">
							{format(T.count, {
								shown: rows.length,
								total: counts.ALL,
							})}
						</p>
					) : null}

					{audits.isError ? (
						<Alert
							variant="error"
							type="banner"
							title={adminDashboardContent.common.listError}
							description={audits.errorMessage ?? undefined}
							primaryAction={{
								label: adminDashboardContent.common.retry,
								onClick: () => void audits.refetch(),
							}}
						/>
					) : audits.isLoading ? (
						<p
							role="status"
							className="py-8 text-center text-sm text-fg-secondary"
						>
							{L.cards.loading}
						</p>
					) : rows.length === 0 ? (
						<CardEmpty Icon={Building2} align="center" title={T.noMatch} />
					) : (
						<>
							{/* Tablet and desktop: sortable table. */}
							<div className="hidden md:block">
								<DataTable<DealerLoadRow>
									data={rows}
									columns={columns}
									enablePagination
									pageSize={10}
									sorting={tableSorting}
									onSortingChange={setTableSorting}
									getRowId={(row) => row.key}
									ariaLabel={T.title}
									minWidth="lg"
								/>
							</div>
							{/* Phones: one compact row per dealer. */}
							<div className="md:hidden">
								<AuditMiniList
									audits={rows.map((row) => row.primary)}
									ariaLabel={T.title}
									onOpen={openAudit}
									showReviewer
								/>
							</div>
						</>
					)}
				</div>
			</Card>
		</PageSectionLayout>
	);
}
