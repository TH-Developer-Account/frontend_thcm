// modules/audit/dealerAudit/components/AdminLoadCards.tsx
//
// The two dashboard cards: reviewers with their load, and dealers with their
// current stage. Also the All / HO / BO toggle the dealer views share.
// Presentation only: the page owns data and navigation.

import { ArrowRight, Building2, Users } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "../../../../components/common/Badge";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { SearchInput } from "../../../../components/forms/SearchInput";
import { CardEmpty } from "../../../../components/ui/CardSkeleton";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import { adminLoadContent as L } from "../content/admin-load.content.ts";
import { formatDashboardText as format } from "../content/admin-dashboard.content.ts";
import {
	countByOffice,
	filterDealerRowsByOffice,
	getAuditStage,
	searchDealerRows,
	type AuditFocus,
	sortDealerRowsByUrgency,
	type DealerLoadRow,
	type OfficeFilter,
	type ReviewerSummary,
} from "../utils/dashboard-load.logic.ts";
import {
	getAuditStatusBadgeVariant,
	getAuditStatusLabel,
} from "../utils/dealer-audit.status.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import { AuditDueLabel } from "./AuditStatusBadge";

const T = L.cards;

/** Order of the "Show" filter on the tracker pages. Each entry is an AuditFocus. */
export const FOCUS_ORDER: readonly AuditFocus[] = [
	"ALL",
	"PAST_DUE",
	"DUE_SOON",
	"NOT_STARTED",
	"DEALER_FILLING",
	"AWAITING_REVIEW",
	"IN_REVIEW",
	"DEALER_CLARIFICATION",
	"AWAITING_APPROVAL",
	"CLOSED",
];

export const FOCUS_OPTIONS: { value: AuditFocus; label: string }[] =
	FOCUS_ORDER.map((value) => ({
		value,
		label: L.filters.focusOptions[value],
	}));
/** Rows shown on a dashboard card before "View all". */
const CARD_ROWS = 6;

const initialsOf = (name: string): string =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");

// ── Office toggle ─────────────────────────────────────────────────────

interface OfficeToggleProps {
	value: OfficeFilter;
	onChange: (value: OfficeFilter) => void;
	counts: Record<OfficeFilter, number>;
	className?: string;
}

/** All / HO / BO as a segmented control with counts. */
export function OfficeToggle({
	value,
	onChange,
	counts,
	className,
}: OfficeToggleProps) {
	return (
		<FilterTabs<OfficeFilter>
			ariaLabel={T.office.ariaLabel}
			variant="soft"
			className={className}
			value={value}
			onChange={onChange}
			items={(["ALL", "HEAD_OFFICE", "BRANCH_OFFICE"] as const).map((key) => ({
				value: key,
				label: T.office[key],
				count: counts[key],
				badgeVariant: value === key ? "brand" : "neutral",
			}))}
		/>
	);
}

/** Stage name as a pill. Closed audits show their final status instead. */
export function StagePill({
	status,
}: {
	status: DealerLoadRow["primary"]["status"];
}) {
	const stage = getAuditStage(status);
	return (
		<Badge
			text={stage === "CLOSED" ? getAuditStatusLabel(status) : L.stages[stage]}
			variant={getAuditStatusBadgeVariant(status)}
			size="sm"
		/>
	);
}

// ── Reviewer card ─────────────────────────────────────────────────────

interface ReviewerLoadCardProps {
	reviewers: readonly ReviewerSummary[];
	loading: boolean;
	onViewAll: () => void;
}

export function ReviewerLoadCard({
	reviewers,
	loading,
	onViewAll,
}: ReviewerLoadCardProps) {
	const shown = reviewers.slice(0, CARD_ROWS);
	const busiest = Math.max(1, ...reviewers.map((reviewer) => reviewer.open));
	const hidden = reviewers.length - shown.length;

	return (
		<Card
			variant="outlined"
			padding="default"
			className="min-w-0"
			title={T.reviewer.title}
			subtitle={
				loading
					? undefined
					: format(T.reviewer.subtitle, { count: reviewers.length })
			}
			actions={
				<Button
					type="button"
					text={T.viewAll}
					Icon={ArrowRight}
					iconPosition="right"
					appearance="standard"
					variant="outline"
					size="sm"
					onClick={onViewAll}
				/>
			}
		>
			{loading ? (
				<p role="status" className="py-6 text-center text-sm text-fg-secondary">
					{T.loading}
				</p>
			) : shown.length === 0 ? (
				<CardEmpty Icon={Users} align="center" title={T.reviewer.empty} />
			) : (
				<ul className="flex flex-col divide-y divide-line">
					{shown.map((reviewer) => {
						const name = reviewer.reviewerName ?? L.reviewer.unassigned;
						return (
							<li
								key={reviewer.key}
								className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[auto_minmax(0,1fr)_minmax(7rem,10rem)]"
							>
								<span
									aria-hidden="true"
									className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-subtle text-xs font-semibold text-accent-text"
								>
									{reviewer.reviewerName ? initialsOf(name) : "?"}
								</span>
								<div className="min-w-0">
									<p className="truncate text-sm font-semibold text-fg">
										{name}
									</p>
									<p className="truncate text-xs text-fg-secondary">
										{reviewer.outlets === 1
											? T.reviewer.outletsOne
											: format(T.reviewer.outlets, { count: reviewer.outlets })}
										{reviewer.zones.length > 0
											? ` · ${
													reviewer.zones.length === 1
														? T.reviewer.zonesOne
														: format(T.reviewer.zones, {
																count: reviewer.zones.length,
															})
												}`
											: ""}
									</p>
								</div>
								<div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
									<div className="flex items-center justify-between gap-2 text-xs">
										<span className="font-medium tabular-nums text-fg">
											{format(T.reviewer.openOf, {
												open: reviewer.open,
												total: reviewer.total,
											})}
										</span>
										{reviewer.pastDue > 0 ? (
											<Badge
												text={format(T.reviewer.pastDue, {
													count: reviewer.pastDue,
												})}
												variant="danger"
												size="sm"
											/>
										) : null}
									</div>
									<div
										className="h-1.5 overflow-hidden rounded-full bg-[var(--color-bg-muted)]"
										role="progressbar"
										aria-valuemin={0}
										aria-valuemax={busiest}
										aria-valuenow={reviewer.open}
										aria-label={format(T.reviewer.openOf, {
											open: reviewer.open,
											total: reviewer.total,
										})}
									>
										<div
											className="h-full rounded-full bg-[var(--color-brand)]"
											style={{ width: `${(reviewer.open / busiest) * 100}%` }}
										/>
									</div>
								</div>
							</li>
						);
					})}
				</ul>
			)}
			{hidden > 0 ? (
				<p className="mt-2 text-center text-xs text-fg-secondary">
					{format(T.reviewer.more, { count: hidden })}
				</p>
			) : null}
		</Card>
	);
}

// ── Dealer card ───────────────────────────────────────────────────────

interface DealerLoadCardProps {
	/** Every dealer row, any office type. */
	rows: readonly DealerLoadRow[];
	loading: boolean;
	onViewAll: () => void;
	onOpenAudit: (auditId: string) => void;
	/** Office toggle and search. Dashboard hides them. */
	showFilters?: boolean;
}

export function DealerLoadCard({
	rows,
	loading,
	onViewAll,
	onOpenAudit,
	showFilters = true,
}: DealerLoadCardProps) {
	const [office, setOffice] = useState<OfficeFilter>("ALL");
	const [query, setQuery] = useState("");

	const counts = useMemo(() => countByOffice(rows), [rows]);
	const visible = useMemo(
		() =>
			sortDealerRowsByUrgency(
				searchDealerRows(filterDealerRowsByOffice(rows, office), query),
			),
		[rows, office, query],
	);
	const shown = visible.slice(0, CARD_ROWS);
	const hidden = visible.length - shown.length;

	return (
		<Card
			variant="outlined"
			padding="default"
			className="min-w-0"
			title={T.dealer.title}
			subtitle={
				loading
					? undefined
					: format(T.dealer.subtitle, { count: counts[office] })
			}
			actions={
				<Button
					type="button"
					text={T.viewAll}
					Icon={ArrowRight}
					iconPosition="right"
					appearance="standard"
					variant="outline"
					size="sm"
					onClick={onViewAll}
				/>
			}
		>
			{showFilters ? (
				<div className="mb-2 flex flex-col gap-2">
					<OfficeToggle value={office} onChange={setOffice} counts={counts} />
					<SearchInput
						value={query}
						onChange={setQuery}
						placeholder={T.dealer.searchPlaceholder}
					/>
				</div>
			) : null}

			{loading ? (
				<p role="status" className="py-6 text-center text-sm text-fg-secondary">
					{T.loading}
				</p>
			) : shown.length === 0 ? (
				<CardEmpty
					Icon={Building2}
					align="center"
					title={rows.length === 0 ? T.dealer.empty : T.dealer.noMatch}
				/>
			) : (
				<ul className="flex flex-col divide-y divide-line">
					{shown.map((row) => (
						<li
							key={row.key}
							className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-3"
						>
							<div className="min-w-0 flex-1 basis-40">
								<button
									type="button"
									onClick={() => onOpenAudit(row.primary.id)}
									className="max-w-full truncate text-left text-sm font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
								>
									{row.dealerName}
								</button>
								<p className="truncate text-xs text-fg-secondary">
									{[row.dealerCode, row.location].filter(Boolean).join(" · ")}
								</p>
							</div>
							<div className="flex flex-wrap items-center justify-end gap-2">
								{row.facilityType ? (
									<Badge
										text={
											row.facilityType === "HEAD_OFFICE"
												? T.office.HEAD_OFFICE
												: T.office.BRANCH_OFFICE
										}
										variant="neutral"
										size="sm"
									/>
								) : null}
								<StagePill status={row.primary.status} />
								<span className="text-xs">
									<AuditDueLabel
										status={row.primary.status}
										dueAt={row.primary.dueAt}
									/>
								</span>
							</div>
						</li>
					))}
				</ul>
			)}
			{hidden > 0 ? (
				<p className="mt-2 text-center text-xs text-fg-secondary">
					{format(T.dealer.more, { count: hidden })}
				</p>
			) : null}
		</Card>
	);
}

// ── Compact audit list (phones) ───────────────────────────────────────

interface AuditMiniListProps {
	audits: readonly DealerAuditListItem[];
	ariaLabel: string;
	onOpen: (audit: DealerAuditListItem) => void;
	/** Show the reviewer under each dealer. */
	showReviewer?: boolean;
}

/** One audit per row: dealer, stage, due date. Used under 768px in place of tables. */
export function AuditMiniList({
	audits,
	ariaLabel,
	onOpen,
	showReviewer = false,
}: AuditMiniListProps) {
	return (
		<ul className="flex flex-col divide-y divide-line" aria-label={ariaLabel}>
			{audits.map((audit) => (
				<li key={audit.id} className="py-3">
					<div className="flex items-start justify-between gap-2">
						<div className="min-w-0">
							<button
								type="button"
								onClick={() => onOpen(audit)}
								className="max-w-full truncate text-left text-sm font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
							>
								{audit.dealerName}
							</button>
							<p className="truncate text-xs text-fg-secondary">
								{[audit.auditNumber, formatPeriodLabel(audit.period)]
									.filter(Boolean)
									.join(" · ")}
							</p>
							{showReviewer && audit.assignedReviewer ? (
								<p className="truncate text-xs text-fg-secondary">
									{audit.assignedReviewer.name}
								</p>
							) : null}
						</div>
						<StagePill status={audit.status} />
					</div>
					<div className="mt-1.5 text-xs">
						<AuditDueLabel status={audit.status} dueAt={audit.dueAt} />
					</div>
				</li>
			))}
		</ul>
	);
}
