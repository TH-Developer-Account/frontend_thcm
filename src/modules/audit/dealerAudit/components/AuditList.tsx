// modules/audit/dealerAudit/cycle/components/AuditList.tsx
//
// One searchable, sortable list of audits for My audits, the review queue,
// approvals, reports and the dashboards: a table on desktop, cards on phones.
// Each audit has exactly one primary action; rows themselves are not clickable.
// Search and sort run in the browser on the audits passed in.

import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { useMemo, useState, type ReactNode } from "react";

import Button from "../../../../components/common/Button";
import Pagination from "../../../../components/common/Pagination";
import { SearchInput } from "../../../../components/forms/SearchInput";
import SelectInput from "../../../../components/forms/SelectInput";
import DataTable from "../../../../components/ui/tables/DataTable/DataTable";
import AuditStatusBadge, {
	AuditDueLabel,
} from "./AuditStatusBadge";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import { dealerCycleContent as content } from "../content/dealer-cycle.content.ts";
import AuditSummaryCard, {
	getAuditProgress,
	type AuditCardAction,
} from "./AuditSummaryCard";
import { PageEmpty, PageError, PageLoading } from "./AuditPageStates";

export type AuditListSort = "priority" | "dueAt" | "updatedAt" | "dealerName";
type SortField = Exclude<AuditListSort, "priority"> | "status" | "score";

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

const SORT_OPTIONS: { value: AuditListSort; label: string }[] = [
	{ value: "priority", label: "Needs action first" },
	{ value: "dueAt", label: "Nearest deadline first" },
	{ value: "updatedAt", label: "Newest first" },
	{ value: "dealerName", label: "Dealer A to Z" },
];

const toSorting = (sort: AuditListSort): SortingState =>
	sort === "priority" ? [] : [{ id: sort, desc: sort === "updatedAt" }];

const scoreOf = (audit: DealerAuditListItem): number | null =>
	audit.finalScore ?? audit.reviewerScore ?? audit.selfScore;

const time = (value: string | null | undefined): number =>
	value ? new Date(value).getTime() : Number.MAX_SAFE_INTEGER;

const compare: Record<
	SortField,
	(a: DealerAuditListItem, b: DealerAuditListItem) => number
> = {
	dueAt: (a, b) => time(a.dueAt) - time(b.dueAt),
	updatedAt: (a, b) => time(a.updatedAt) - time(b.updatedAt),
	dealerName: (a, b) => a.dealerName.localeCompare(b.dealerName),
	status: (a, b) => a.status.localeCompare(b.status),
	score: (a, b) => (scoreOf(a) ?? -1) - (scoreOf(b) ?? -1),
};

const isSortField = (value: string): value is SortField => value in compare;

const matches = (audit: DealerAuditListItem, query: string): boolean =>
	[
		audit.dealerName,
		audit.dealerCode,
		audit.location,
		audit.auditNumber,
		audit.templateName,
		formatPeriodLabel(audit.period),
		audit.status.replaceAll("_", " "),
		audit.assignedReviewer?.name,
	]
		.filter(Boolean)
		.join(" ")
		.toLowerCase()
		.includes(query);

interface AuditListProps {
	audits: readonly DealerAuditListItem[];
	ariaLabel: string;
	loading?: boolean;
	errorMessage?: string | null;
	onRetry?: () => void;
	getAction: (audit: DealerAuditListItem) => AuditCardAction | undefined;
	/** Extra control beside the primary action, e.g. "Email report again". */
	secondary?: (audit: DealerAuditListItem) => ReactNode;
	/** "priority" keeps the order the page passes in. */
	defaultSort?: AuditListSort;
	showReviewer?: boolean;
	emptyTitle: string;
	emptyHelp?: string;
}

export default function AuditList({
	audits,
	ariaLabel,
	loading = false,
	errorMessage,
	onRetry,
	getAction,
	secondary,
	defaultSort = "priority",
	showReviewer = false,
	emptyTitle,
	emptyHelp,
}: AuditListProps) {
	const [search, setSearch] = useState("");
	const [sorting, setSorting] = useState<SortingState>(() =>
		toSorting(defaultSort),
	);
	const [pageIndex, setPageIndex] = useState(0);
	const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

	const visible = useMemo(() => {
		const query = search.trim().toLowerCase();
		const found = query
			? audits.filter((audit) => matches(audit, query))
			: [...audits];
		const [first] = sorting;
		if (!first || !isSortField(first.id)) return found;
		const by = compare[first.id];
		return found.sort((a, b) => (first.desc ? by(b, a) : by(a, b)));
	}, [audits, search, sorting]);

	const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
	// A search or filter can leave fewer pages than the one you were on.
	const currentPage = Math.min(pageIndex, totalPages - 1);
	const shown = visible.slice(
		currentPage * pageSize,
		currentPage * pageSize + pageSize,
	);
	const sortValue =
		SORT_OPTIONS.find(
			(option) => option.value === (sorting[0]?.id ?? "priority"),
		) ?? null;
	const sortOptions =
		defaultSort === "priority"
			? SORT_OPTIONS
			: SORT_OPTIONS.filter((option) => option.value !== "priority");

	// Plain function: column cells call the latest getAction on every render.
	const columns: ColumnDef<DealerAuditListItem>[] = [
		{
			id: "dealerName",
			accessorKey: "dealerName",
			header: "Dealer",
			cell: ({ row }) => (
				<div className="min-w-44">
					<p className="font-semibold text-fg">{row.original.dealerName}</p>
					<p className="text-xs text-fg-secondary">
						{[
							row.original.dealerCode,
							row.original.location,
							row.original.facilityType,
						]
							.filter(Boolean)
							.join(" · ")}
					</p>
				</div>
			),
		},
		{
			id: "period",
			header: "Period",
			enableSorting: false,
			cell: ({ row }) => (
				<div className="whitespace-nowrap">
					<p>{formatPeriodLabel(row.original.period)}</p>
					<p className="text-xs text-fg-secondary">
						{row.original.auditNumber}
					</p>
				</div>
			),
		},
		...(showReviewer
			? [
					{
						id: "reviewer",
						header: "Reviewer",
						enableSorting: false,
						cell: ({ row }) => row.original.assignedReviewer?.name ?? "—",
					} satisfies ColumnDef<DealerAuditListItem>,
				]
			: []),
		{
			id: "status",
			accessorKey: "status",
			header: "Status",
			cell: ({ row }) => <AuditStatusBadge status={row.original.status} />,
		},
		{
			id: "progress",
			header: "Progress",
			enableSorting: false,
			cell: ({ row }) => {
				const progress = getAuditProgress(row.original);
				return (
					<div className="min-w-28">
						<div
							className="h-2 overflow-hidden rounded-full bg-line"
							aria-hidden="true"
						>
							<div
								className="h-full bg-accent"
								style={{ width: `${progress.percent}%` }}
							/>
						</div>
						<p className="mt-1 whitespace-nowrap text-xs text-fg-secondary">
							{progress.label}
						</p>
					</div>
				);
			},
		},
		{
			id: "dueAt",
			accessorKey: "dueAt",
			header: "Due",
			cell: ({ row }) => (
				<AuditDueLabel
					status={row.original.status}
					dueAt={row.original.dueAt}
				/>
			),
		},
		{
			id: "score",
			accessorFn: (audit) => scoreOf(audit) ?? -1,
			header: "Score",
			meta: { align: "right" as const },
			cell: ({ row }) => {
				const score = scoreOf(row.original);
				return (
					<span className="whitespace-nowrap tabular-nums">
						{score === null ? "—" : `${score} / ${row.original.maxScore}`}
					</span>
				);
			},
		},
		{
			id: "actions",
			header: () => <span className="sr-only">Action</span>,
			enableSorting: false,
			meta: { align: "right" as const },
			cell: ({ row }) => {
				const action = getAction(row.original);
				return (
					<div className="flex items-center justify-end gap-2 whitespace-nowrap">
						{action ? (
							<Button
								type="button"
								text={action.label}
								Icon={action.Icon}
								appearance="standard"
								variant="outline"
								size="sm"
								disabled={action.disabled}
								onClick={action.onClick}
							/>
						) : null}
						{secondary?.(row.original)}
					</div>
				);
			},
		},
	];

	if (loading) return <PageLoading />;
	if (errorMessage) {
		return <PageError message={errorMessage} onRetry={() => onRetry?.()} />;
	}
	if (audits.length === 0) {
		return <PageEmpty title={emptyTitle} help={emptyHelp} />;
	}

	return (
		<div className="space-y-3">
			<div className="grid grid-cols-1 gap-3 md:grid-cols-3">
				<SearchInput
					value={search}
					onChange={(value) => {
						setSearch(value);
						setPageIndex(0);
					}}
					placeholder="Search dealer, code, location, period or status"
					containerClassName="md:col-span-2"
				/>
				<SelectInput
					name="auditSort"
					aria-label={`Sort ${ariaLabel}`}
					options={sortOptions}
					value={sortValue}
					placeholder="Sort by"
					onChange={(option) => {
						const next = SORT_OPTIONS.find((o) => o.value === option?.value);
						setSorting(toSorting(next?.value ?? defaultSort));
						setPageIndex(0);
					}}
				/>
			</div>

			<p className="sr-only" role="status">
				{visible.length} audits shown
			</p>

			{visible.length === 0 ? (
				<PageEmpty
					title="No matching audits"
					help="Try a different dealer, code or status."
				/>
			) : (
				<>
					<div className="hidden rounded-xl border border-line bg-surface lg:block">
						<DataTable<DealerAuditListItem>
							data={shown}
							columns={columns}
							sorting={sorting}
							onSortingChange={setSorting}
							manualSorting
							enablePagination={false}
							getRowId={(row) => row.id}
							ariaLabel={ariaLabel}
							minWidth="lg"
						/>
					</div>
					<ul
						className="grid gap-3 md:grid-cols-2 md:gap-4 lg:hidden"
						aria-label={ariaLabel}
					>
						{shown.map((audit) => (
							<li key={audit.id}>
								<AuditSummaryCard
									audit={audit}
									primaryAction={getAction(audit)}
									secondary={secondary?.(audit)}
									showReviewer={showReviewer}
									showScore={scoreOf(audit) !== null}
									note={
										audit.openClarificationCount > 0 ? (
											<span className="font-medium text-caution-text">
												{content.myAudits.reviewerRemarks} (
												{audit.openClarificationCount})
											</span>
										) : null
									}
								/>
							</li>
						))}
					</ul>
					{visible.length > PAGE_SIZE_OPTIONS[0] ? (
						<div className="flex flex-col items-center gap-1">
							<p className="text-xs text-fg-secondary" aria-live="polite">
								{`Showing ${currentPage * pageSize + 1}–${currentPage * pageSize + shown.length} of ${visible.length}`}
							</p>
							<Pagination
								pageIndex={currentPage}
								pageSize={pageSize}
								totalPages={totalPages}
								pageSizeOptions={PAGE_SIZE_OPTIONS}
								onPageChange={setPageIndex}
								onPageSizeChange={(size) => {
									setPageSize(size);
									setPageIndex(0);
								}}
							/>
						</div>
					) : null}
				</>
			)}
		</div>
	);
}
