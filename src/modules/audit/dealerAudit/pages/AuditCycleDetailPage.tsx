// modules/audit/dealerAudit/pages/AuditCycleDetailPage.tsx
//
// One audit cycle on a full page: its period, due date and template, how many
// dealers are assigned (HO and BO), the reviewers with their dealer counts,
// progress by stage, and a searchable list of the dealers. Built from the same
// audit list as the dashboard; the cycle comes from the :cycleKey in the URL.

import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { AlertTriangle, Building2, ListChecks, UserCheck, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import SelectInput from "../../../../components/forms/SelectInput";
import { SearchInput } from "../../../../components/forms/SearchInput";
import { CardEmpty } from "../../../../components/ui/CardSkeleton";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import { PageHeader } from "../../../../components/ui/PageHeader";
import DataTable from "../../../../components/ui/tables/DataTable/DataTable";
import SimpleViewTable, {
	type SimpleTableColumn,
} from "../../../../components/ui/tables/SimpleViewTable";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { formatAuditDate } from "../../shared/execution/audit-execution.format.ts";
import {
	AuditMiniList,
	OfficeToggle,
	StagePill,
} from "../components/AdminLoadCards";
import { CycleDueText, CycleStatusBadge } from "../components/AuditCycleList";
import { officeTypeText } from "../components/AuditLoadTables";
import { AuditDueLabel } from "../components/AuditStatusBadge";
import {
	adminDashboardContent,
	formatDashboardText as format,
} from "../content/admin-dashboard.content.ts";
import { adminLoadContent as L } from "../content/admin-load.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { useAdminDashboardAudits } from "../hooks/useAdminDashboardAudits";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import {
	AUDIT_STAGE_ORDER,
	LEGACY_CYCLE_PREFIX,
	countByOffice,
	filterDealerRowsByOffice,
	flattenDealerRows,
	getAuditCycles,
	getDealerLoadZones,
	searchDealerRows,
	sortDealerRowsByUrgency,
	type CycleReviewerRow,
	type DealerLoadRow,
	type OfficeFilter,
} from "../utils/dashboard-load.logic.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";

const T = L.cycles;
const D = T.detail;
const DASH = adminDashboardContent.common.dash;
const ALL_REVIEWERS = "";

const NAME_BUTTON =
	"min-w-0 max-w-full break-words text-left font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<div className="min-w-0">
			<dt className="text-xs font-medium uppercase tracking-wide text-fg-secondary">
				{label}
			</dt>
			<dd className="mt-0.5 break-words text-sm text-fg">{children}</dd>
		</div>
	);
}

export default function AuditCycleDetailPage() {
	const navigate = useNavigate();
	const { cycleKey = "" } = useParams<{ cycleKey: string }>();
	const audits = useAdminDashboardAudits();

	const [query, setQuery] = useState("");
	const [office, setOffice] = useState<OfficeFilter>("ALL");
	const [reviewer, setReviewer] = useState<string>(ALL_REVIEWERS);
	const [tableSorting, setTableSorting] = useState<SortingState>([]);

	const cycle = useMemo(
		() =>
			getAuditCycles(audits.items, formatPeriodLabel).find(
				(candidate) => candidate.key === cycleKey,
			) ?? null,
		[audits.items, cycleKey],
	);

	const openAudit = (audit: DealerAuditListItem): void => {
		void navigate(DEALER_AUDIT_ROUTES.audits.detail(audit.id));
	};

	const baseRows = useMemo(() => {
		if (!cycle) return [];
		const now = new Date();
		const scoped = cycle.audits.filter(
			(audit) =>
				reviewer === ALL_REVIEWERS || audit.assignedReviewer?.id === reviewer,
		);
		return searchDealerRows(
			flattenDealerRows(getDealerLoadZones(scoped, now)),
			query,
		);
	}, [cycle, reviewer, query]);

	const counts = useMemo(() => countByOffice(baseRows), [baseRows]);
	const rows = useMemo(
		() => sortDealerRowsByUrgency(filterDealerRowsByOffice(baseRows, office)),
		[baseRows, office],
	);

	const reviewerOptions = useMemo(
		() => [
			{ value: ALL_REVIEWERS, label: D.reviewerFilterAll },
			...(cycle?.reviewers ?? [])
				.filter((row) => row.reviewerName !== null)
				.map((row) => ({ value: row.key, label: row.reviewerName ?? "" })),
		],
		[cycle],
	);

	const dealerColumns = useMemo<ColumnDef<DealerLoadRow>[]>(
		() => [
			{
				id: "dealer",
				header: L.dealerTracker.columns.dealer,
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
				header: L.dealerTracker.columns.office,
				accessorFn: (row) => row.facilityType ?? "",
				cell: ({ row }) => officeTypeText(row.original.facilityType),
			},
			{
				id: "zone",
				header: L.dealerTracker.columns.zone,
				accessorFn: (row) => row.zone ?? "",
				cell: ({ row }) => row.original.zone ?? DASH,
			},
			{
				id: "reviewer",
				header: L.dealerTracker.columns.reviewer,
				accessorFn: (row) => row.primary.assignedReviewer?.name ?? "",
				cell: ({ row }) => row.original.primary.assignedReviewer?.name ?? DASH,
			},
			{
				id: "stage",
				header: L.dealerTracker.columns.stage,
				accessorFn: (row) => row.primary.status,
				cell: ({ row }) => <StagePill status={row.original.primary.status} />,
			},
			{
				id: "due",
				header: L.dealerTracker.columns.due,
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

	const reviewerColumns: SimpleTableColumn<CycleReviewerRow>[] = [
		{
			key: "reviewer",
			header: D.reviewerColumns.reviewer,
			widthUnits: 3,
			render: (row) => row.reviewerName ?? L.reviewer.unassigned,
		},
		{
			key: "dealers",
			header: D.reviewerColumns.dealers,
			widthUnits: 1,
			align: "right",
			render: (row) => row.dealers,
		},
		{
			key: "zones",
			header: D.reviewerColumns.zones,
			widthUnits: 2,
			render: (row) => (row.zones.length > 0 ? row.zones.join(", ") : DASH),
		},
		{
			key: "open",
			header: D.reviewerColumns.open,
			widthUnits: 1,
			align: "right",
			render: (row) => row.open,
		},
		{
			key: "pastDue",
			header: D.reviewerColumns.pastDue,
			widthUnits: 1,
			align: "right",
			render: (row) =>
				row.pastDue > 0 ? (
					<span className="font-semibold text-danger-text">{row.pastDue}</span>
				) : (
					DASH
				),
		},
	];

	const header = (title: string, subtitle?: string) => (
		<PageHeader
			navigation={{
				variant: "breadcrumbs",
				ariaLabel: "Audit cycle",
				breadcrumbs: [
					{ label: "Home Screen", href: "/" },
					{ label: D.back, href: DEALER_AUDIT_ROUTES.audits.list },
					{ label: title },
				],
				separator: "›",
			}}
			headerText={title}
			subtitleText={subtitle}
		/>
	);

	if (audits.isError) {
		return (
			<PageSectionLayout className="audit-page">
				{header(T.tabs.cycles)}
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
			</PageSectionLayout>
		);
	}

	if (audits.isLoading) {
		return (
			<PageSectionLayout className="audit-page">
				{header(T.tabs.cycles)}
				<p role="status" className="py-8 text-center text-sm text-fg-secondary">
					{L.cards.loading}
				</p>
			</PageSectionLayout>
		);
	}

	if (!cycle) {
		return (
			<PageSectionLayout className="audit-page">
				{header(T.tabs.cycles)}
				<Card variant="outlined" padding="default">
					<CardEmpty
						Icon={ListChecks}
						align="center"
						title={D.notFound}
						action={
							<Button
								type="button"
								text={D.back}
								appearance="standard"
								variant="outline"
								onClick={() => void navigate(DEALER_AUDIT_ROUTES.audits.list)}
							/>
						}
					/>
				</Card>
			</PageSectionLayout>
		);
	}

	const namedReviewers = cycle.reviewers.filter(
		(row) => row.reviewerName !== null,
	).length;

	return (
		<PageSectionLayout className="audit-page">
			{header(
				cycle.name,
				cycle.key.startsWith(LEGACY_CYCLE_PREFIX) ? T.legacyNote : undefined,
			)}

			<MetricGrid variant="soft" aria-label={cycle.name}>
				<MetricCard
					label={D.kpi.dealers}
					value={String(cycle.dealers)}
					description={format(T.dealersSplit, {
						ho: cycle.headOffice,
						bo: cycle.branchOffice,
					})}
					tone="info"
					Icon={Building2}
				/>
				<MetricCard
					label={D.kpi.reviewers}
					value={String(namedReviewers)}
					description={
						cycle.unassigned > 0
							? format(L.kpi.withReviewer.hint, { unassigned: cycle.unassigned })
							: undefined
					}
					tone="pending"
					Icon={UserCheck}
				/>
				<MetricCard
					label={D.kpi.open}
					value={String(cycle.open)}
					description={format(L.kpi.open.hint, { total: cycle.audits.length })}
					tone="info"
					Icon={ListChecks}
				/>
				<MetricCard
					label={D.kpi.pastDue}
					value={String(cycle.pastDue)}
					tone={cycle.pastDue > 0 ? "danger" : "default"}
					Icon={AlertTriangle}
				/>
			</MetricGrid>

			<div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] items-start gap-4">
				<Card variant="outlined" padding="default" title={D.sectionDetails}>
					<dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
						<Field label={D.fields.period}>
							{formatPeriodLabel(cycle.period)}
						</Field>
						<Field label={D.fields.status}>
							<CycleStatusBadge cycle={cycle} />
						</Field>
						<Field label={D.fields.due}>
							<CycleDueText cycle={cycle} />
						</Field>
						<Field label={D.fields.launched}>
							{formatAuditDate(cycle.launchedAt)}
						</Field>
						<Field label={D.fields.template}>
							{cycle.templateNames.join(", ") || DASH}
						</Field>
						<Field label={D.fields.dealers}>{cycle.dealers}</Field>
						<Field label={D.fields.outlets}>
							{format(T.dealersSplit, {
								ho: cycle.headOffice,
								bo: cycle.branchOffice,
							})}
						</Field>
					</dl>
				</Card>

				<Card variant="outlined" padding="default" title={D.sectionStages}>
					<ul className="flex flex-col gap-2">
						{AUDIT_STAGE_ORDER.map((stage) => {
							const count = cycle.stages[stage];
							const percent =
								cycle.audits.length > 0
									? (count / cycle.audits.length) * 100
									: 0;
							return (
								<li
									key={stage}
									className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_2rem] items-center gap-3 text-sm"
								>
									<span className="truncate text-fg-secondary">
										{L.stages[stage]}
									</span>
									<div
										className="h-2 overflow-hidden rounded-full bg-[var(--color-bg-muted)]"
										aria-hidden="true"
									>
										<div
											className="h-full rounded-full bg-[var(--color-brand)]"
											style={{ width: `${percent}%` }}
										/>
									</div>
									<span className="text-right font-medium tabular-nums text-fg">
										{count}
									</span>
								</li>
							);
						})}
					</ul>
				</Card>
			</div>

			<Card variant="outlined" padding="default" title={D.sectionReviewers}>
				<SimpleViewTable
					data={cycle.reviewers}
					columns={reviewerColumns}
					getRowId={(row) => row.key}
					ariaLabel={D.sectionReviewers}
					maxHeight="320px"
				/>
			</Card>

			<Card variant="outlined" padding="default" title={D.sectionDealers}>
				<div className="flex flex-col gap-3">
					<OfficeToggle value={office} onChange={setOffice} counts={counts} />
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
						<SearchInput
							value={query}
							onChange={setQuery}
							placeholder={D.dealerSearch}
						/>
						<SelectInput
							name="cycle-reviewer"
							aria-label={D.reviewerFilter}
							options={reviewerOptions}
							value={reviewerOptions.find((o) => o.value === reviewer) ?? null}
							onChange={(option) => setReviewer(option?.value ?? ALL_REVIEWERS)}
						/>
					</div>

					{rows.length === 0 ? (
						<CardEmpty Icon={Users} align="center" title={D.noDealers} />
					) : (
						<>
							<div className="hidden md:block">
								<DataTable<DealerLoadRow>
									data={rows}
									columns={dealerColumns}
									enablePagination
									pageSize={10}
									sorting={tableSorting}
									onSortingChange={setTableSorting}
									getRowId={(row) => row.key}
									ariaLabel={D.sectionDealers}
									minWidth="lg"
								/>
							</div>
							<div className="md:hidden">
								<AuditMiniList
									audits={rows.map((row) => row.primary)}
									ariaLabel={D.sectionDealers}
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
