// modules/audit/dealerAudit/components/AuditCycleList.tsx
//
// The "Audit cycles" view of the audit listing: one row per launched cycle with
// its period, due date, dealers, reviewers and progress. Opening a cycle goes
// to its detail page. Search, status filter and sort run in the browser on the
// audit list the dashboard already loads.

import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { CalendarDays, Layers } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import { Badge } from "../../../../components/common/Badge";
import Button from "../../../../components/common/Button";
import SelectInput from "../../../../components/forms/SelectInput";
import { SearchInput } from "../../../../components/forms/SearchInput";
import { CardEmpty } from "../../../../components/ui/CardSkeleton";
import DataTable from "../../../../components/ui/tables/DataTable/DataTable";
import { formatAuditDate } from "../../shared/execution/audit-execution.format.ts";
import { adminLoadContent as L } from "../content/admin-load.content.ts";
import { formatDashboardText as format } from "../content/admin-dashboard.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { useAdminDashboardAudits } from "../hooks/useAdminDashboardAudits";
import {
	getAuditCycles,
	matchesCycleSearch,
	type AuditCycleSummary,
} from "../utils/dashboard-load.logic.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";

const T = L.cycles;

type StatusFilter = "ALL" | "ACTIVE" | "CLOSED";
type SortKey = "due" | "dealers" | "name";

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
	{ value: "ALL", label: T.statusAll },
	{ value: "ACTIVE", label: T.statusActive },
	{ value: "CLOSED", label: T.statusClosed },
];

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
	{ value: "due", label: T.sort.due },
	{ value: "dealers", label: T.sort.dealers },
	{ value: "name", label: T.sort.name },
];

/** Closed share of a cycle as a labelled bar. */
function CycleProgress({ cycle }: { cycle: AuditCycleSummary }) {
	const total = cycle.audits.length;
	const percent = total > 0 ? Math.round((cycle.closed / total) * 100) : 0;
	const label = format(T.progress, { closed: cycle.closed, total });
	return (
		<div className="min-w-[7rem]">
			<p className="mb-1 text-xs tabular-nums text-fg-secondary">{label}</p>
			<div
				className="h-1.5 overflow-hidden rounded-full bg-[var(--color-bg-muted)]"
				role="progressbar"
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={percent}
				aria-label={label}
			>
				<div
					className="h-full rounded-full bg-[var(--color-brand)]"
					style={{ width: `${percent}%` }}
				/>
			</div>
		</div>
	);
}

export function CycleStatusBadge({ cycle }: { cycle: AuditCycleSummary }) {
	return (
		<Badge
			text={cycle.status === "ACTIVE" ? T.statusActive : T.statusClosed}
			variant={cycle.status === "ACTIVE" ? "info" : "neutral"}
			withIcon
		/>
	);
}

export function CycleDueText({ cycle }: { cycle: AuditCycleSummary }) {
	if (!cycle.dueAt) {
		return <span className="text-xs text-fg-muted">{T.noDue}</span>;
	}
	return (
		<span className="flex flex-col text-sm">
			<span className="text-fg">{formatAuditDate(cycle.dueAt)}</span>
			{cycle.pastDue > 0 ? (
				<span className="text-xs font-semibold text-danger-text">
					{format(T.pastDue, { count: cycle.pastDue })}
				</span>
			) : null}
		</span>
	);
}

export default function AuditCycleList() {
	const navigate = useNavigate();
	const audits = useAdminDashboardAudits();

	const [query, setQuery] = useState("");
	const [status, setStatus] = useState<StatusFilter>("ALL");
	const [sort, setSort] = useState<SortKey>("due");
	const [tableSorting, setTableSorting] = useState<SortingState>([]);

	const cycles = useMemo(
		() => getAuditCycles(audits.items, formatPeriodLabel),
		[audits.items],
	);

	const rows = useMemo(() => {
		const filtered = cycles
			.filter((cycle) => status === "ALL" || cycle.status === status)
			.filter((cycle) => matchesCycleSearch(cycle, query, formatPeriodLabel));
		if (sort === "dealers") {
			return [...filtered].sort((a, b) => b.dealers - a.dealers);
		}
		if (sort === "name") {
			return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
		}
		return filtered; // getAuditCycles already orders by due date.
	}, [cycles, status, query, sort]);

	const columns = useMemo<ColumnDef<AuditCycleSummary>[]>(
		() => [
			{
				id: "cycle",
				header: T.columns.cycle,
				accessorFn: (cycle) => cycle.name.toLowerCase(),
				cell: ({ row }) => (
					<div className="min-w-0">
						<Link
							to={DEALER_AUDIT_ROUTES.cycles.detail(row.original.key)}
							className="break-words font-semibold text-accent-text hover:underline"
						>
							{row.original.name}
						</Link>
						<span className="block truncate text-xs text-fg-muted">
							{row.original.templateNames.join(", ")}
						</span>
					</div>
				),
			},
			{
				id: "period",
				header: T.columns.period,
				accessorFn: (cycle) =>
					`${cycle.period.year}-${cycle.period.quarter ?? 0}`,
				cell: ({ row }) => formatPeriodLabel(row.original.period),
			},
			{
				id: "due",
				header: T.columns.dueDate,
				accessorFn: (cycle) => cycle.dueAt ?? "9999",
				cell: ({ row }) => <CycleDueText cycle={row.original} />,
			},
			{
				id: "dealers",
				header: T.columns.dealers,
				accessorFn: (cycle) => cycle.dealers,
				cell: ({ row }) => (
					<span className="flex flex-col">
						<span className="font-medium tabular-nums text-fg">
							{row.original.dealers}
						</span>
						<span className="text-xs text-fg-muted">
							{format(T.dealersSplit, {
								ho: row.original.headOffice,
								bo: row.original.branchOffice,
							})}
						</span>
					</span>
				),
			},
			{
				id: "reviewers",
				header: T.columns.reviewers,
				accessorFn: (cycle) => cycle.reviewers.length,
				cell: ({ row }) =>
					format(T.reviewersCount, {
						count: row.original.reviewers.filter(
							(reviewer) => reviewer.reviewerName !== null,
						).length,
					}),
			},
			{
				id: "progress",
				header: T.columns.progress,
				enableSorting: false,
				cell: ({ row }) => <CycleProgress cycle={row.original} />,
			},
			{
				id: "status",
				header: T.columns.status,
				accessorFn: (cycle) => cycle.status,
				cell: ({ row }) => <CycleStatusBadge cycle={row.original} />,
			},
		],
		[],
	);

	const openCycle = (cycle: AuditCycleSummary): void => {
		void navigate(DEALER_AUDIT_ROUTES.cycles.detail(cycle.key));
	};

	return (
		<div className="flex flex-col gap-3">
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_12rem_13rem]">
				<SearchInput
					value={query}
					onChange={setQuery}
					placeholder={T.searchPlaceholder}
					containerClassName="sm:col-span-2 lg:col-span-1"
				/>
				<SelectInput
					name="cycle-status"
					aria-label={T.statusLabel}
					options={STATUS_OPTIONS}
					value={STATUS_OPTIONS.find((o) => o.value === status) ?? null}
					onChange={(option) => setStatus(option?.value ?? "ALL")}
				/>
				<SelectInput
					name="cycle-sort"
					aria-label={T.sortLabel}
					options={SORT_OPTIONS}
					value={SORT_OPTIONS.find((o) => o.value === sort) ?? null}
					onChange={(option) => {
						setSort(option?.value ?? "due");
						setTableSorting([]);
					}}
				/>
			</div>

			{!audits.isLoading && !audits.isError ? (
				<p className="text-sm text-fg-secondary" aria-live="polite">
					{format(T.count, { shown: rows.length, total: cycles.length })}
				</p>
			) : null}

			{audits.isError ? (
				<Alert
					variant="error"
					type="banner"
					title={T.loadError}
					description={audits.errorMessage ?? undefined}
					primaryAction={{
						label: T.retry,
						onClick: () => void audits.refetch(),
					}}
				/>
			) : audits.isLoading ? (
				<p role="status" className="py-8 text-center text-sm text-fg-secondary">
					{L.cards.loading}
				</p>
			) : rows.length === 0 ? (
				<CardEmpty
					Icon={Layers}
					align="center"
					title={cycles.length === 0 ? T.empty : T.noMatch}
				/>
			) : (
				<>
					<div className="hidden md:block">
						<DataTable<AuditCycleSummary>
							data={rows}
							columns={columns}
							enablePagination
							pageSize={10}
							sorting={tableSorting}
							onSortingChange={setTableSorting}
							getRowId={(cycle) => cycle.key}
							onRowClick={openCycle}
							ariaLabel={T.tabs.cycles}
							minWidth="lg"
						/>
					</div>

					<ul className="flex flex-col gap-3 md:hidden" aria-label={T.tabs.cycles}>
						{rows.map((cycle) => (
							<li key={cycle.key}>
								<div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
									<div className="flex items-start justify-between gap-2">
										<div className="min-w-0">
											<p className="text-xs font-medium uppercase tracking-wide text-fg-secondary">
												{formatPeriodLabel(cycle.period)}
											</p>
											<h3 className="break-words text-base font-semibold text-fg">
												{cycle.name}
											</h3>
										</div>
										<CycleStatusBadge cycle={cycle} />
									</div>
									<div className="flex items-center gap-2 text-sm text-fg-secondary">
										<CalendarDays size={16} aria-hidden="true" />
										<CycleDueText cycle={cycle} />
									</div>
									<p className="text-sm text-fg">
										{format(T.dealersSplit, {
											ho: cycle.headOffice,
											bo: cycle.branchOffice,
										})}
										{` · ${cycle.dealers} dealers · ${format(T.reviewersCount, {
											count: cycle.reviewers.filter(
												(reviewer) => reviewer.reviewerName !== null,
											).length,
										})}`}
									</p>
									<CycleProgress cycle={cycle} />
									<Button
										type="button"
										text={T.open}
										appearance="standard"
										variant="brand"
										fullWidth
										onClick={() => openCycle(cycle)}
									/>
								</div>
							</li>
						))}
					</ul>
				</>
			)}
		</div>
	);
}
