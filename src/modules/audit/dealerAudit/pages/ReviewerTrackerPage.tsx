// modules/audit/dealerAudit/pages/ReviewerTrackerPage.tsx
//
// Audit tracker by reviewer: every reviewer with the audits assigned to them,
// each audit's status and due date. Search, zone, "show" and sort narrow the
// list; a reviewer's audits open and close under their header. Computed in the
// browser from the same audit list the dashboard uses.

import { ChevronDown, ChevronRight, Eye, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import { Badge } from "../../../../components/common/Badge";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { SearchInput } from "../../../../components/forms/SearchInput";
import FilterDropdown, {
	type FilterSection,
} from "../../../../components/common/FilterDropdown";
import { CardEmpty } from "../../../../components/ui/CardSkeleton";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { AuditMiniList, FOCUS_OPTIONS } from "../components/AdminLoadCards";
import { AuditLoadTable } from "../components/AuditLoadTables";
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
	filterLoadAudits,
	getReviewerSummaries,
	getZoneNames,
	hasUnzonedAudits,
	isOpenAudit,
	type AuditFocus,
	type ReviewerSummary,
} from "../utils/dashboard-load.logic.ts";

const T = L.reviewerTracker;

type SortKey = "open" | "pastDue" | "name";
type Scope = "OPEN" | "ALL";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
	{ value: "open", label: T.sort.open },
	{ value: "pastDue", label: T.sort.pastDue },
	{ value: "name", label: T.sort.name },
];

type ReviewerFilters = {
	zone: string;
	focus: AuditFocus;
	sort: SortKey;
};

const sortReviewers = (
	rows: readonly ReviewerSummary[],
	sort: SortKey,
): ReviewerSummary[] =>
	[...rows].sort((a, b) => {
		// The "no reviewer yet" row always leads: it is work nobody owns.
		if (a.reviewerName === null) return -1;
		if (b.reviewerName === null) return 1;
		if (sort === "name") return a.reviewerName.localeCompare(b.reviewerName);
		const diff = sort === "pastDue" ? b.pastDue - a.pastDue : b.open - a.open;
		return diff || a.reviewerName.localeCompare(b.reviewerName);
	});

export default function ReviewerTrackerPage() {
	const navigate = useNavigate();
	const audits = useAdminDashboardAudits();

	const [query, setQuery] = useState("");
	const [zone, setZone] = useState<string>(ALL_ZONES);
	const [focus, setFocus] = useState<AuditFocus>("ALL");
	const [sort, setSort] = useState<SortKey>("open");
	const [scope, setScope] = useState<Scope>("OPEN");
	// null = default: only the first reviewer starts open.
	const [openKeys, setOpenKeys] = useState<string[] | null>(null);

	const openAudit = (audit: DealerAuditListItem): void => {
		void navigate(DEALER_AUDIT_ROUTES.audits.detail(audit.id));
	};

	const rows = useMemo(() => {
		const now = new Date();
		const filtered = filterLoadAudits(
			audits.items,
			{ query, zone, focus },
			now,
		);
		const scoped = scope === "OPEN" ? filtered.filter(isOpenAudit) : filtered;
		return sortReviewers(getReviewerSummaries(scoped, now), sort);
	}, [audits.items, query, zone, focus, sort, scope]);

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

	// Zone, show and sort live in one filter panel next to the search.
	const filterSections = useMemo<FilterSection<ReviewerFilters>[]>(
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
				key: "sort",
				label: T.sortLabel,
				options: SORT_OPTIONS,
				columns: 1,
			},
		],
		[zoneOptions],
	);
	const handleFilterChange = (updated: Partial<ReviewerFilters>): void => {
		if (updated.zone !== undefined) setZone(updated.zone);
		if (updated.focus !== undefined) setFocus(updated.focus);
		if (updated.sort !== undefined) setSort(updated.sort);
	};
	const clearFilterPanel = (): void => {
		setZone(ALL_ZONES);
		setFocus("ALL");
		setSort("open");
	};
	const activeFilterCount =
		(zone !== ALL_ZONES ? 1 : 0) +
		(focus !== "ALL" ? 1 : 0) +
		(sort !== "open" ? 1 : 0);

	const searching = query.trim() !== "";
	const isOpen = (key: string, index: number): boolean =>
		searching || (openKeys === null ? index === 0 : openKeys.includes(key));
	const toggle = (key: string): void => {
		const current = openKeys ?? (rows[0] ? [rows[0].key] : []);
		setOpenKeys(
			current.includes(key)
				? current.filter((k) => k !== key)
				: [...current, key],
		);
	};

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
				padding="none"
				title={
					<FilterTabs<Scope>
						ariaLabel={T.showClosed}
						variant="soft"
						value={scope}
						onChange={setScope}
						items={[
							{ value: "OPEN", label: L.kpi.open.label },
							{ value: "ALL", label: T.showClosed },
						]}
						className="border-b-0 mb-0"
					/>
				}
				actions={
					<div className="flex w-full items-center gap-2">
						<SearchInput
							value={query}
							onChange={setQuery}
							placeholder={T.searchPlaceholder}
							containerClassName="w-full"
						/>
						<FilterDropdown<ReviewerFilters>
							filters={{ zone, focus, sort }}
							sections={filterSections}
							activeFilterCount={activeFilterCount}
							onChange={handleFilterChange}
							onClearAll={clearFilterPanel}
						/>
					</div>
				}
				headerClassName="pb-0"
			/>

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
				<p role="status" className="py-8 text-center text-sm text-fg-secondary">
					{L.cards.loading}
				</p>
			) : rows.length === 0 ? (
				<Card variant="outlined" padding="default">
					<CardEmpty Icon={Users} align="center" title={T.noReviewers} />
				</Card>
			) : (
				<div className="flex flex-col gap-3">
					{rows.map((row, index) => {
						const expanded = isOpen(row.key, index);
						const name = row.reviewerName ?? L.reviewer.unassigned;
						const panelId = `reviewer-panel-${row.key}`;
						return (
							<Card key={row.key} variant="outlined" padding="default">
								<button
									type="button"
									className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
									aria-expanded={expanded}
									aria-controls={panelId}
									onClick={() => toggle(row.key)}
								>
									<span className="flex min-w-0 items-center gap-3">
										{expanded ? (
											<ChevronDown size={18} aria-hidden="true" />
										) : (
											<ChevronRight size={18} aria-hidden="true" />
										)}
										<span className="min-w-0">
											<span className="block truncate text-sm font-semibold text-fg">
												{name}
											</span>
											<span className="block text-xs text-fg-secondary">
												{format(T.summary, {
													open: row.open,
													total: row.total,
													outlets: row.outlets,
												})}
												{row.zones.length > 0
													? ` · ${row.zones.join(", ")}`
													: ""}
											</span>
										</span>
									</span>
									{row.pastDue > 0 ? (
										<Badge
											text={format(T.pastDue, { count: row.pastDue })}
											variant="danger"
											size="sm"
										/>
									) : null}
								</button>

								{expanded ? (
									<div id={panelId} className="mt-3 border-t border-line pt-3">
										{row.audits.length === 0 ? (
											<CardEmpty Icon={Eye} align="center" title={T.noAudits} />
										) : (
											<>
												<div className="hidden md:block">
													<AuditLoadTable
														audits={row.audits}
														ariaLabel={name}
														onOpen={openAudit}
														renderActions={(audit) => (
															<Button
																type="button"
																text="Open"
																Icon={Eye}
																appearance="standard"
																variant="outline"
																size="sm"
																onClick={() => openAudit(audit)}
															/>
														)}
													/>
												</div>
												<div className="md:hidden">
													<AuditMiniList
														audits={row.audits}
														ariaLabel={name}
														onOpen={openAudit}
													/>
												</div>
											</>
										)}
									</div>
								) : null}
							</Card>
						);
					})}
				</div>
			)}
		</PageSectionLayout>
	);
}
