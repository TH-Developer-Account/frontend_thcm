// modules/audit/dealerAudit/components/AuditLoadTables.tsx
//
// Tables for the admin "load" views: one row per reviewer, dealers grouped by
// zone and then office type, and the audit list for the row picked. Also the
// stage, status and office cells the role dashboards reuse. Presentation only:
// the page owns filters, selection and row actions.

import { MapPin } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "../../../../components/common/Badge";
import Button from "../../../../components/common/Button";
import SimpleViewTable, {
	type SimpleTableColumn,
} from "../../../../components/ui/tables/SimpleViewTable";
import { adminLoadContent as L } from "../content/admin-load.content.ts";
import { adminDashboardContent, formatDashboardText as format } from "../content/admin-dashboard.content.ts";
import {
	getAuditStage,
	getPendingWorkingDays,
	isOpenAudit,
	type DealerLoadRow,
	type DealerLoadZone,
	type ReviewerLoadRow,
	NO_ZONE,
} from "../utils/dashboard-load.logic.ts";
import {
	getAuditStatusBadgeVariant,
	getAuditStatusLabel,
	getAuditWaitingOn,
} from "../utils/dealer-audit.status.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import type {
	DealerAuditListItem,
	DealerAuditStatus,
} from "../types/dealer-audit.types.ts";
import type { DealerFacilityType } from "../types/dealer-template.types.ts";
import { AuditDueLabel } from "./AuditStatusBadge";

const DASH = adminDashboardContent.common.dash;

const NAME_BUTTON =
	"min-w-0 max-w-full break-words text-left font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Head office, branch office, or "not set". */
export const officeTypeText = (value: DealerFacilityType | null): string => {
	if (value === null) return L.officeTypes.none;
	return value === "HEAD_OFFICE"
		? L.officeTypes.HEAD_OFFICE
		: L.officeTypes.BRANCH_OFFICE;
};

/** Stage name, with who the audit is waiting on underneath. */
export function AuditStageCell({ status }: { status: DealerAuditStatus }) {
	const waiting = getAuditWaitingOn(status);
	return (
		<span className="flex min-w-0 flex-col">
			<span className="text-sm font-medium text-fg">
				{L.stages[getAuditStage(status)]}
			</span>
			{waiting ? (
				<span className="text-xs text-fg-secondary">{L.waitingOn[waiting]}</span>
			) : null}
		</span>
	);
}

/** Status badge with its icon. */
export function AuditStatusCell({ status }: { status: DealerAuditStatus }) {
	return (
		<Badge
			text={getAuditStatusLabel(status)}
			variant={getAuditStatusBadgeVariant(status)}
			withIcon
		/>
	);
}

/** Working days an open audit has been pending. Closed audits show a dash. */
export function PendingCell({ audit }: { audit: DealerAuditListItem }) {
	if (!isOpenAudit(audit)) {
		return <span className="text-fg-muted">{DASH}</span>;
	}
	const days = getPendingWorkingDays(audit);
	return (
		<span className="tabular-nums text-fg">
			{days === 0 ? L.detail.pendingToday : format(L.detail.pendingDays, { days })}
		</span>
	);
}

/** A count that reads as a dash at zero. Past-due counts use the danger tone. */
function Count({ value, danger = false }: { value: number; danger?: boolean }) {
	if (value === 0) {
		return <span className="tabular-nums text-fg-muted">{DASH}</span>;
	}
	return (
		<span
			className={`tabular-nums ${danger ? "font-semibold text-danger-text" : "font-medium text-fg"}`}
		>
			{value}
		</span>
	);
}

/** Bar scaled against the busiest row. */
function LoadBar({ value, max }: { value: number; max: number }) {
	const width = max > 0 ? (value / max) * 100 : 0;
	return (
		<div
			aria-hidden="true"
			className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--color-bg-muted)]"
		>
			<div
				className="h-full rounded-full bg-[var(--color-brand)]"
				style={{ width: `${width}%` }}
			/>
		</div>
	);
}

// ── By reviewer ───────────────────────────────────────────────────────

interface ReviewerLoadTableProps {
	rows: ReviewerLoadRow[];
	loading?: boolean;
	selectedKey: string | null;
	onSelect: (key: string) => void;
	ariaLabel: string;
}

/** One row per reviewer: open audits, stage breakdown, past due, next due. */
export function ReviewerLoadTable({
	rows,
	loading = false,
	selectedKey,
	onSelect,
	ariaLabel,
}: ReviewerLoadTableProps) {
	const busiest = rows.reduce((max, row) => Math.max(max, row.open), 0);

	const columns: SimpleTableColumn<ReviewerLoadRow>[] = [
		{
			key: "reviewer",
			header: L.reviewer.columns.reviewer,
			widthUnits: 3,
			render: (row) =>
				row.reviewerName === null ? (
					<span className="font-semibold text-danger-text">
						{L.reviewer.unassigned}
					</span>
				) : (
					<button
						type="button"
						className={NAME_BUTTON}
						aria-pressed={row.key === selectedKey}
						onClick={() => onSelect(row.key)}
					>
						{row.reviewerName}
					</button>
				),
		},
		{
			key: "open",
			header: L.reviewer.columns.open,
			widthUnits: 2,
			render: (row) => (
				<div className="flex items-center gap-2">
					<span className="w-6 font-semibold tabular-nums text-fg">
						{row.open}
					</span>
					<LoadBar value={row.open} max={busiest} />
				</div>
			),
		},
		{
			key: "awaitingReview",
			header: L.reviewer.columns.awaitingReview,
			widthUnits: 1,
			render: (row) => <Count value={row.awaitingReview} />,
		},
		{
			key: "inReview",
			header: L.reviewer.columns.inReview,
			widthUnits: 1,
			render: (row) => <Count value={row.inReview} />,
		},
		{
			key: "clarification",
			header: L.reviewer.columns.clarification,
			widthUnits: 1,
			render: (row) => <Count value={row.clarification} />,
		},
		{
			key: "awaitingApproval",
			header: L.reviewer.columns.awaitingApproval,
			widthUnits: 1,
			render: (row) => <Count value={row.awaitingApproval} />,
		},
		{
			key: "pastDue",
			header: L.reviewer.columns.pastDue,
			widthUnits: 1,
			render: (row) => <Count value={row.pastDue} danger />,
		},
		{
			key: "nextDue",
			header: L.reviewer.columns.nextDue,
			widthUnits: 2,
			render: (row) =>
				row.nextDue ? (
					<AuditDueLabel status={row.nextDue.status} dueAt={row.nextDue.dueAt} />
				) : (
					DASH
				),
		},
		{
			key: "view",
			header: L.reviewer.columns.action,
			align: "right",
			widthUnits: 2,
			render: (row) => (
				<Button
					type="button"
					text={L.reviewer.viewAudits}
					appearance="standard"
					variant="outline"
					size="sm"
					onClick={() => onSelect(row.key)}
				/>
			),
		},
	];

	return (
		<SimpleViewTable
			data={rows}
			columns={columns}
			getRowId={(row) => row.key}
			ariaLabel={ariaLabel}
			loading={loading}
		/>
	);
}

// ── By dealer (zone → office type → dealer) ───────────────────────────

interface DealerLoadGroupsProps {
	zones: DealerLoadZone[];
	loading?: boolean;
	selectedKey: string | null;
	onSelect: (key: string) => void;
	ariaLabel: string;
}

/** Zone sections, each with one table per office type. */
export function DealerLoadGroups({
	zones,
	loading = false,
	selectedKey,
	onSelect,
	ariaLabel,
}: DealerLoadGroupsProps) {
	const columns: SimpleTableColumn<DealerLoadRow>[] = [
		{
			key: "dealer",
			header: L.dealer.columns.dealer,
			widthUnits: 3,
			render: (row) => (
				<>
					<button
						type="button"
						className={NAME_BUTTON}
						aria-pressed={row.key === selectedKey}
						onClick={() => onSelect(row.key)}
					>
						{row.dealerName}
					</button>
					<span className="block truncate text-xs text-fg-muted">
						{row.dealerCode ?? DASH}
					</span>
					{row.location ? (
						<span className="flex min-w-0 items-center gap-1 text-xs text-fg-muted">
							<MapPin className="size-3 shrink-0" aria-hidden="true" />
							<span className="truncate" title={row.location}>
								{row.location}
							</span>
						</span>
					) : null}
				</>
			),
		},
		{
			key: "audits",
			header: L.dealer.columns.audits,
			widthUnits: 2,
			render: (row) => (
				<span className="text-sm tabular-nums text-fg">
					{format(L.dealer.auditsCount, {
						open: row.open,
						total: row.audits.length,
					})}
				</span>
			),
		},
		{
			key: "stage",
			header: L.dealer.columns.stage,
			widthUnits: 2,
			render: (row) => (
				<div className="flex flex-col gap-1">
					<AuditStageCell status={row.primary.status} />
					{row.audits.length > 1 ? (
						<span className="text-xs text-fg-muted">
							{format(L.dealer.moreAudits, { count: row.audits.length - 1 })}
						</span>
					) : null}
				</div>
			),
		},
		{
			key: "status",
			header: L.dealer.columns.status,
			widthUnits: 2,
			render: (row) => <AuditStatusCell status={row.primary.status} />,
		},
		{
			key: "reviewer",
			header: L.dealer.columns.reviewer,
			widthUnits: 2,
			render: (row) =>
				row.reviewers.length > 0 ? (
					<span title={row.reviewers.join(", ")}>{row.reviewers.join(", ")}</span>
				) : (
					DASH
				),
		},
		{
			key: "due",
			header: L.dealer.columns.due,
			widthUnits: 2,
			render: (row) => (
				<AuditDueLabel status={row.primary.status} dueAt={row.primary.dueAt} />
			),
		},
		{
			key: "view",
			header: L.dealer.columns.action,
			align: "right",
			widthUnits: 2,
			render: (row) => (
				<Button
					type="button"
					text={L.dealer.viewAudits}
					appearance="standard"
					variant="outline"
					size="sm"
					onClick={() => onSelect(row.key)}
				/>
			),
		},
	];

	return (
		<div className="flex flex-col gap-6" aria-label={ariaLabel}>
			{zones.map((zone) => {
				const zoneName = zone.zone ?? L.filters.zoneNone;
				return (
					<section
						key={zone.zone ?? NO_ZONE}
						aria-label={zoneName}
						className="flex flex-col gap-3"
					>
						<header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2">
							<h3 className="text-base font-semibold text-fg">{zoneName}</h3>
							<p className="text-xs tabular-nums text-fg-secondary">
								{format(L.dealer.zoneSummary, {
									dealers: zone.dealers,
									audits: zone.audits,
									pastDue: zone.pastDue,
								})}
							</p>
						</header>
						{zone.offices.map((office) => (
							<div
								key={office.facilityType ?? "none"}
								className="flex flex-col gap-2"
							>
								<h4 className="text-xs font-semibold uppercase tracking-wide text-fg-secondary">
									{officeTypeText(office.facilityType)} · {office.rows.length}
								</h4>
								<SimpleViewTable
									data={office.rows}
									loading={loading}
									columns={columns}
									getRowId={(row) => row.key}
									ariaLabel={`${zoneName}, ${officeTypeText(office.facilityType)}`}
								/>
							</div>
						))}
					</section>
				);
			})}
		</div>
	);
}

// ── Audit list (detail for the picked reviewer or dealer) ─────────────

interface AuditLoadTableProps {
	audits: DealerAuditListItem[];
	loading?: boolean;
	ariaLabel: string;
	onOpen: (audit: DealerAuditListItem) => void;
	/** The row's action menu, supplied by the page so permissions stay there. */
	renderActions: (audit: DealerAuditListItem) => ReactNode;
}

export function AuditLoadTable({
	audits,
	loading = false,
	ariaLabel,
	onOpen,
	renderActions,
}: AuditLoadTableProps) {
	const columns: SimpleTableColumn<DealerAuditListItem>[] = [
		{
			key: "dealer",
			header: L.detail.columns.dealer,
			widthUnits: 3,
			render: (audit) => (
				<>
					<button type="button" className={NAME_BUTTON} onClick={() => onOpen(audit)}>
						{audit.dealerName}
					</button>
					<span className="block truncate text-xs text-fg-muted">
						{audit.auditNumber}
					</span>
				</>
			),
		},
		{
			key: "zone",
			header: L.detail.columns.zone,
			widthUnits: 1,
			render: (audit) => audit.zone ?? DASH,
		},
		{
			key: "office",
			header: L.detail.columns.office,
			widthUnits: 2,
			render: (audit) => officeTypeText(audit.facilityType),
		},
		{
			key: "period",
			header: L.detail.columns.period,
			widthUnits: 2,
			render: (audit) => formatPeriodLabel(audit.period),
		},
		{
			key: "stage",
			header: L.detail.columns.stage,
			widthUnits: 2,
			render: (audit) => <AuditStageCell status={audit.status} />,
		},
		{
			key: "status",
			header: L.detail.columns.status,
			widthUnits: 2,
			render: (audit) => <AuditStatusCell status={audit.status} />,
		},
		{
			key: "pending",
			header: L.detail.columns.pending,
			widthUnits: 2,
			render: (audit) => <PendingCell audit={audit} />,
		},
		{
			key: "reviewer",
			header: L.detail.columns.reviewer,
			widthUnits: 2,
			render: (audit) => audit.assignedReviewer?.name ?? DASH,
		},
		{
			key: "due",
			header: L.detail.columns.due,
			widthUnits: 2,
			render: (audit) => (
				<AuditDueLabel status={audit.status} dueAt={audit.dueAt} />
			),
		},
		{
			key: "action",
			header: L.detail.columns.action,
			align: "right",
			widthUnits: 2,
			render: (audit) => renderActions(audit),
		},
	];

	return (
		<SimpleViewTable
			data={audits}
			columns={columns}
			getRowId={(audit) => audit.id}
			ariaLabel={ariaLabel}
			maxHeight="420px"
			loading={loading}
		/>
	);
}
