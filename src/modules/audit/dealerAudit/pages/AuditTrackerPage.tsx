// modules/audit/dealerAudit/pages/AuditTrackerPage.tsx
//
// Admin / audit-manager control room: the full audit list (server-side filters + paging)
// and per-row actions: open, remind, change reviewer (reason required), view report.
// "Download summary" exports the CURRENT filtered list as CSV.

import type { ColumnDef } from "@tanstack/react-table";
import {
	BellRing,
	Download,
	Eye,
	FileCheck2,
	Plus,
	Send,
	UserCog,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import ActionMenu from "../../../../components/common/ActionMenu";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { SearchInput } from "../../../../components/forms/SearchInput";
import FilterDropdown, {
	type FilterSection,
} from "../../../../components/common/FilterDropdown";
import { PageHeader } from "../../../../components/ui/PageHeader";
import DataTable from "../../../../components/ui/tables/DataTable/DataTable";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { dealerCycleApi } from "../api/dealer-cycle.api.ts";
import AuditSummaryCard from "../components/AuditSummaryCard";
import {
	dealerCycleContent as content,
	formatCycleMessage as format,
} from "../content/dealer-cycle.content.ts";
import {
	buildAuditsCsv,
	canRemindAudit,
	isAuditOverdue,
} from "../utils/dealer-cycle.logic.ts";
import { useSendReminders, useTrackerSummary } from "../hooks/useDealerCycle";
import { AuditDueLabel } from "../components/AuditStatusBadge";
import AuditStatusBadge from "../components/AuditStatusBadge";
import {
	ConfirmActionDialog,
	ReassignReviewerDialog,
} from "../components/AuditWorkflowDialogs";
import { dealerAuditContent } from "../content/dealer-audit.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import {
	formatPeriodLabel,
	getSelectableYears,
} from "../utils/dealer-audit.sla.ts";
import {
	AUDIT_STATUS_FILTER_ORDER,
	getAuditStatusLabel,
	isReportAvailableStatus,
	isTerminalAuditStatus,
} from "../utils/dealer-audit.status.ts";
import type {
	DealerAuditListItem,
	DealerAuditQuarter,
} from "../types/dealer-audit.types.ts";
import { useDealerAuditSession } from "../hooks/useDealerAuditAccess";
import { useDealerAuditListParams } from "../hooks/useDealerAuditListParams";
import { useReassignReviewer } from "../hooks/useDealerAuditMutations";
import { useAuditZones, useDealerAuditList } from "../hooks/useDealerAudits";

const text = content.tracker;
const listText = dealerAuditContent.ui.list;
const ALL_VALUE = "";
const QUARTERS: readonly DealerAuditQuarter[] = [1, 2, 3];

interface FilterOption {
	value: string;
	label: string;
}

type TrackerFilters = {
	status: string;
	year: string;
	quarter: string;
	zone: string;
};

const downloadCsv = (fileName: string, csv: string): void => {
	const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" });
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = fileName;
	document.body.appendChild(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(url);
};

export default function AuditTrackerPage() {
	const navigate = useNavigate();
	const { permissions } = useDealerAuditSession();
	const params = useDealerAuditListParams();
	const audits = useDealerAuditList(params.listParams);
	// Used only for the overdue count that enables "Remind overdue".
	const summary = useTrackerSummary({
		periodType: params.listParams.periodType,
		year: params.listParams.year,
		quarter: params.listParams.quarter,
	});
	const reminders = useSendReminders();
	const reassign = useReassignReviewer();

	const [reassignTarget, setReassignTarget] =
		useState<DealerAuditListItem | null>(null);
	const [isRemindAllOpen, setIsRemindAllOpen] = useState(false);
	const [actionError, setActionError] = useState<string | null>(null);
	const [isExporting, setIsExporting] = useState(false);

	const statusOptions = useMemo<FilterOption[]>(
		() => [
			{ value: ALL_VALUE, label: listText.allStatuses },
			...AUDIT_STATUS_FILTER_ORDER.map((status) => ({
				value: status,
				label: getAuditStatusLabel(status),
			})),
		],
		[],
	);
	const yearOptions = useMemo<FilterOption[]>(
		() => [
			{ value: ALL_VALUE, label: listText.allYears },
			...getSelectableYears().map((year) => ({
				value: String(year),
				label: formatPeriodLabel({ type: "YEARLY", year, quarter: null }),
			})),
		],
		[],
	);
	const quarterOptions = useMemo<FilterOption[]>(
		() => [
			{ value: ALL_VALUE, label: listText.allQuarters },
			...QUARTERS.map((q) => ({
				value: String(q),
				label: listText.quarters[q],
			})),
		],
		[],
	);

	const zones = useAuditZones();
	const zoneOptions = useMemo<FilterOption[]>(
		() => [
			{ value: ALL_VALUE, label: listText.allZones },
			...(zones.data ?? []).map((zone) => ({ value: zone, label: zone })),
		],
		[zones.data],
	);

	const trackerFilters: TrackerFilters = {
		status: params.status ?? ALL_VALUE,
		year: params.year === null ? ALL_VALUE : String(params.year),
		quarter: params.quarter === null ? ALL_VALUE : String(params.quarter),
		zone: params.zone,
	};

	// Status, year, quarter and zone live in one filter panel next to the search.
	const filterSections = useMemo<FilterSection<TrackerFilters>[]>(
		() => [
			{
				type: "radio",
				key: "status",
				label: listText.filters.status,
				options: statusOptions,
				columns: 1,
			},
			{
				type: "radio",
				key: "year",
				label: listText.filters.year,
				options: yearOptions,
				columns: 1,
			},
			{
				type: "radio",
				key: "quarter",
				label: listText.filters.quarter,
				options: quarterOptions,
				columns: 1,
			},
			{
				type: "radio",
				key: "zone",
				label: listText.filters.zone,
				options: zoneOptions,
				columns: 1,
			},
		],
		[statusOptions, yearOptions, quarterOptions, zoneOptions],
	);
	const handleFilterChange = (updated: Partial<TrackerFilters>): void => {
		if (updated.status !== undefined) {
			params.setStatus(
				AUDIT_STATUS_FILTER_ORDER.find((s) => s === updated.status) ?? null,
			);
		}
		if (updated.year !== undefined) {
			params.setYear(updated.year ? Number(updated.year) : null);
		}
		if (updated.quarter !== undefined) {
			params.setQuarter(
				QUARTERS.find((q) => String(q) === updated.quarter) ?? null,
			);
		}
		if (updated.zone !== undefined) params.setZone(updated.zone);
	};
	// Clears only the panel filters; the search box keeps its text.
	const clearFilterPanel = (): void => {
		params.setStatus(null);
		params.setYear(null);
		params.setQuarter(null);
		params.setZone("");
	};
	const activeFilterCount =
		(params.status !== null ? 1 : 0) +
		(params.year !== null ? 1 : 0) +
		(params.quarter !== null ? 1 : 0) +
		(params.zone !== "" ? 1 : 0);
	const hasAnyFilter =
		params.hasActiveFilters || params.searchInput.trim() !== "";

	const canManage = permissions.canAssignAudit;

	const remindOne = (audit: DealerAuditListItem): void => {
		setActionError(null);
		reminders.mutate(
			{ auditIds: [audit.id] },
			{
				onError: (error) =>
					setActionError(getAuditActionErrorMessage(error, "reminder")),
			},
		);
	};

	const handleRemindAllOverdue = async (): Promise<void> => {
		const all = await dealerCycleApi.getAllAudits({ ...params.listParams });
		const targets = all.filter(
			(audit) => isAuditOverdue(audit) && canRemindAudit(audit),
		);
		if (targets.length === 0) return;
		await reminders.mutateAsync({ auditIds: targets.map((audit) => audit.id) });
	};

	const handleDownload = async (): Promise<void> => {
		setActionError(null);
		setIsExporting(true);
		try {
			const all = await dealerCycleApi.getAllAudits({ ...params.listParams });
			downloadCsv(
				`dealer-audit-summary-${new Date().toISOString().slice(0, 10)}.csv`,
				buildAuditsCsv(all, getAuditStatusLabel),
			);
		} catch (error) {
			setActionError(getAuditActionErrorMessage(error, "summary"));
		} finally {
			setIsExporting(false);
		}
	};

	const rowActions = (audit: DealerAuditListItem) => [
		{
			id: "open",
			label: text.actions.open,
			Icon: Eye,
			onClick: () => navigate(DEALER_AUDIT_ROUTES.audits.detail(audit.id)),
		},
		{
			id: "remind",
			label: text.actions.remind,
			Icon: BellRing,
			hidden: !canManage || !canRemindAudit(audit),
			onClick: () => remindOne(audit),
		},
		{
			id: "reassign",
			label: text.actions.reassign,
			Icon: UserCog,
			hidden:
				!permissions.canReassignReviewer || isTerminalAuditStatus(audit.status),
			onClick: () => setReassignTarget(audit),
		},
		{
			id: "report",
			label: text.actions.report,
			Icon: FileCheck2,
			hidden: !isReportAvailableStatus(audit.status),
			onClick: () => navigate(DEALER_AUDIT_ROUTES.audits.report(audit.id)),
		},
	];

	const columns = useMemo<ColumnDef<DealerAuditListItem>[]>(
		() => [
			{
				id: "dealerName",
				header: listText.columns.dealer,
				cell: ({ row }) => (
					<div className="min-w-0">
						<Link
							to={DEALER_AUDIT_ROUTES.audits.detail(row.original.id)}
							className="block truncate font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-focus"
						>
							{row.original.dealerName}
						</Link>
						<p className="truncate text-xs text-fg-muted">
							{[row.original.dealerCode, row.original.location]
								.filter(Boolean)
								.join(" · ")}
						</p>
					</div>
				),
			},
			{
				id: "period",
				header: listText.columns.period,
				enableSorting: false,
				cell: ({ row }) => formatPeriodLabel(row.original.period),
			},
			{
				id: "zone",
				header: listText.columns.zone,
				enableSorting: false,
				cell: ({ row }) => row.original.zone ?? "—",
			},
			{
				id: "status",
				header: listText.columns.status,
				cell: ({ row }) => <AuditStatusBadge status={row.original.status} />,
			},
			{
				id: "reviewer",
				header: listText.columns.reviewer,
				enableSorting: false,
				cell: ({ row }) => row.original.assignedReviewer?.name ?? "—",
			},
			{
				id: "dueAt",
				header: listText.columns.due,
				cell: ({ row }) => (
					<AuditDueLabel
						status={row.original.status}
						dueAt={row.original.dueAt}
					/>
				),
			},
			{
				id: "progress",
				header: listText.columns.progress,
				enableSorting: false,
				cell: ({ row }) => (
					<span className="tabular-nums">
						{`${row.original.completedItems}/${row.original.totalItems}`}
					</span>
				),
			},
			{
				id: "actions",
				header: "",
				enableSorting: false,
				cell: ({ row }) => (
					<ActionMenu<DealerAuditListItem>
						row={row.original}
						actions={rowActions(row.original)}
						ariaLabel={`${text.actions.more}: ${row.original.dealerName}`}
					/>
				),
			},
		],
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[canManage, permissions.canReassignReviewer],
	);

	const sorting = [
		{
			id: params.listParams.sortBy,
			desc: params.listParams.sortOrder === "desc",
		},
	];

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader headerText={text.title} subtitleText={text.subtitle} />

			<div className="audit-stack">
				<Card
					title={
						<SearchInput
							value={params.searchInput}
							onChange={params.setSearchInput}
							placeholder={listText.searchPlaceholder}
							containerClassName="w-full "
						/>
					}
					actions={
						<div className="flex w-full flex-wrap items-center gap-2">
							{hasAnyFilter ? (
								<Button
									type="button"
									text={content.common.clearFilters}
									appearance="standard"
									variant="outline"
									size="sm"
									onClick={params.clearFilters}
								/>
							) : null}
							<div className="ml-auto flex flex-wrap gap-2">
								{canManage ? (
									<Button
										type="button"
										text={text.remindOverdue}
										Icon={Send}
										appearance="standard"
										variant="warning-soft"
										disabled={(summary.data?.overdue ?? 0) === 0}
										onClick={() => setIsRemindAllOpen(true)}
									/>
								) : null}
								<Button
									type="button"
									text={text.downloadSummary}
									Icon={Download}
									appearance="standard"
									variant="outline"
									loading={isExporting}
									onClick={() => void handleDownload()}
								/>
								{permissions.canCreateAudit ? (
									<Button
										type="button"
										text={text.newCycle}
										Icon={Plus}
										appearance="standard"
										variant="brand"
										onClick={() => navigate(DEALER_AUDIT_ROUTES.cycles.create)}
									/>
								) : null}
								<FilterDropdown<TrackerFilters>
									filters={trackerFilters}
									sections={filterSections}
									activeFilterCount={activeFilterCount}
									onChange={handleFilterChange}
									onClearAll={clearFilterPanel}
								/>
							</div>
						</div>
					}
				>
					<div className="audit-stack">
						{actionError ? <Alert variant="error" title={actionError} /> : null}
						{audits.isError ? (
							<Alert
								type="banner"
								variant="error"
								title={listText.errorTitle}
								description={audits.errorMessage ?? undefined}
								primaryAction={{
									label: listText.retry,
									onClick: () => void audits.refetch(),
								}}
							/>
						) : null}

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
									const field = (
										["dueAt", "updatedAt", "dealerName", "status"] as const
									).find((f) => f === first?.id);
									if (!first || !field) {
										params.setSort("updatedAt", "desc");
										return;
									}
									params.setSort(field, first.desc ? "desc" : "asc");
								}}
								getRowId={(row) => row.id}
								emptyTitle={listText.emptyTitle}
								emptyDescription={listText.emptyDescription}
								ariaLabel={listText.tableLabel}
								minWidth="lg"
							/>
						</div>

						<ul
							className="grid gap-3 md:hidden"
							aria-label={listText.tableLabel}
						>
							{audits.isLoading ? (
								<li className="text-sm text-fg-secondary" role="status">
									{listText.loading}
								</li>
							) : audits.items.length === 0 ? (
								<li className="rounded-lg border border-dashed border-line-strong bg-surface p-4 text-center text-sm text-fg-secondary">
									<p className="font-medium text-fg">{listText.emptyTitle}</p>
									<p>{listText.emptyDescription}</p>
								</li>
							) : (
								audits.items.map((audit) => (
									<li key={audit.id}>
										<AuditSummaryCard
											audit={audit}
											showReviewer
											primaryAction={{
												label: text.actions.open,
												Icon: Eye,
												onClick: () =>
													navigate(DEALER_AUDIT_ROUTES.audits.detail(audit.id)),
											}}
											secondary={
												<ActionMenu<DealerAuditListItem>
													row={audit}
													actions={rowActions(audit)}
													ariaLabel={`${text.actions.more}: ${audit.dealerName}`}
												/>
											}
										/>
									</li>
								))
							)}
						</ul>
					</div>
				</Card>
			</div>

			<ReassignReviewerDialog
				open={reassignTarget !== null}
				currentReviewerId={reassignTarget?.assignedReviewer?.id ?? null}
				onClose={() => setReassignTarget(null)}
				onSubmit={async ({ reviewerId, reason }) => {
					if (!reassignTarget) return;
					await reassign.mutateAsync({
						auditId: reassignTarget.id,
						reviewerId,
						reason,
					});
				}}
			/>

			<ConfirmActionDialog
				open={isRemindAllOpen}
				title={text.remindOverdue}
				description={format(text.remindOverdueBody, {
					count: summary.data?.overdue ?? 0,
				})}
				confirmText={text.actions.remind}
				onClose={() => setIsRemindAllOpen(false)}
				onConfirm={handleRemindAllOverdue}
			/>
		</PageSectionLayout>
	);
}
