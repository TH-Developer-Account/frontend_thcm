// modules/audit/dealerAudit/pages/RoleAuditDashboard.tsx
//
// Landing page for dealers and reviewers. Same shape as AdminAuditDashboard:
// the metric cards pick the list under them, and every row has one primary
// action. The list shows 5 audits and loads 3 more per click. Below the md
// breakpoint each audit is a tile instead of a table, and scores are hidden.
// Reviewers see the calendar and score donut in the side column (desktop only).
// Everything is computed in the browser from the audit list the server already
// scoped to this user.

import {
	AlertTriangle,
	ArrowRight,
	CalendarClock,
	CheckCircle2,
	CircleDashed,
	Hourglass,
	MapPin,
	Play,
	type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, type ComponentProps } from "react";
import { useNavigate } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import { Badge } from "../../../../components/common/Badge";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { SearchInput } from "../../../../components/forms/SearchInput";
import SelectInput from "../../../../components/forms/SelectInput";
import { CardEmpty } from "../../../../components/ui/CardSkeleton";
import { MetricCard, MetricGrid } from "../../../../components/ui/MetricCard";
import { PageHeader } from "../../../../components/ui/PageHeader";
import SimpleViewTable, {
	type SimpleTableColumn,
} from "../../../../components/ui/tables/SimpleViewTable";
import DetailPageLayout from "../../../../layout/DetailPageLayout";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { formatPercent } from "../../shared/execution/audit-execution.format.ts";
import { dealerCycleContent } from "../content/dealer-cycle.content.ts";
import { computeTrackerSummary } from "../utils/dealer-cycle.logic.ts";
import { AuditDueLabel } from "./AuditStatusBadge";
import AuditCalendar from "./AuditCalendar";
import DonutChart, {
	type DonutSlice,
} from "../../shared/components/DonutChart";
import {
	adminDashboardContent,
	formatDashboardText as format,
} from "../content/admin-dashboard.content.ts";
import {
	buildScoreBands,
	countUnscoredAudits,
	searchAudits,
	SCORE_BAND_HEX,
	sortAudits,
	UNSCORED_HEX,
	type PanelSort,
} from "../utils/admin-dashboard.logic.ts";
import { roleDashboardContent as content } from "../content/role-dashboard.content.ts";
import AuditSummaryCard from "./AuditSummaryCard";
import {
	countInReview,
	countOpenClarifications,
	countPendingItems,
	getDealerRowAction,
	getReviewerRowAction,
	getRolePanelAudits,
	getScoreTrend,
	type DashboardRole,
	type RolePanel,
} from "../utils/role-dashboard.logic.ts";
import { hasDealerDrafts } from "../hooks/useChecklistItemDraft";
import {
	getAuditStatusBadgeVariant,
	getAuditStatusLabel,
} from "../utils/dealer-audit.status.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import { useAllDealerAudits } from "../hooks/useDealerAudits";

/** Rows shown first, then how many each "Load more" click adds. */
const FIRST_PAGE_ROWS = 5;
const NEXT_PAGE_ROWS = 3;
/** Right column width from 1024px up. Narrower than the layout default. */
const SIDE_WIDTH = "20rem";
const MOBILE_QUERY = "(max-width: 767px)";
/** Tiles replace the table below the lg breakpoint (1024px). */
const TILE_QUERY = "(max-width: 1023px)";
const DASH = content.common.dash;

const NAME_BUTTON =
	"min-w-0 max-w-full break-words text-left font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const PANEL_ICON: Record<RolePanel, LucideIcon> = {
	upcoming: CalendarClock,
	pending: Hourglass,
	inProgress: CircleDashed,
	completed: CheckCircle2,
	overdue: AlertTriangle,
};

const SORT_OPTIONS: { value: PanelSort; label: string }[] = [
	{ value: "due", label: content.common.sort.due },
	{ value: "dealer", label: content.common.sort.dealer },
];

type CardTone = ComponentProps<typeof MetricCard>["tone"];

interface PanelCard {
	id: RolePanel;
	label: string;
	hint?: string;
	count: number;
	tone: CardTone;
	Icon: LucideIcon;
}

const toPercentText = (value: number | null): string =>
	value === null ? DASH : formatPercent(value);

/** True while the media query matches. Updates when the window resizes. */
function useMediaMatch(query: string): boolean {
	const [matches, setMatches] = useState<boolean>(() =>
		typeof window === "undefined" ? false : window.matchMedia(query).matches,
	);

	useEffect(() => {
		const media = window.matchMedia(query);
		const update = (): void => setMatches(media.matches);
		update();
		media.addEventListener("change", update);
		return () => media.removeEventListener("change", update);
	}, [query]);

	return matches;
}

function ListError({
	message,
	onRetry,
}: {
	message: string | null;
	onRetry: () => void;
}) {
	return (
		<Alert
			variant="error"
			type="banner"
			title={content.common.listError}
			description={message ?? undefined}
			primaryAction={{ label: content.common.retry, onClick: onRetry }}
		/>
	);
}

export default function RoleAuditDashboard({ role }: { role: DashboardRole }) {
	const navigate = useNavigate();
	const audits = useAllDealerAudits();
	const isMobile = useMediaMatch(MOBILE_QUERY);
	const showTiles = useMediaMatch(TILE_QUERY);
	const isDealer = role === "DEALER";
	const copy = content[role];
	const items = audits.items;
	const ready = !audits.isLoading && !audits.isError;

	const [panel, setPanel] = useState<RolePanel>("pending");
	const [query, setQuery] = useState("");
	const [sort, setSort] = useState<PanelSort>("due");
	const [visibleCount, setVisibleCount] = useState<number>(FIRST_PAGE_ROWS);

	// Changing the list, search or sort starts again from the first page.
	const changePanel = (next: RolePanel): void => {
		setPanel(next);
		setVisibleCount(FIRST_PAGE_ROWS);
	};
	const changeQuery = (next: string): void => {
		setQuery(next);
		setVisibleCount(FIRST_PAGE_ROWS);
	};
	const changeSort = (next: PanelSort): void => {
		setSort(next);
		setVisibleCount(FIRST_PAGE_ROWS);
	};

	// Derived from the list. Recomputed only when the list or role changes.
	const derived = useMemo(() => {
		const now = new Date();
		const trend = getScoreTrend(items);
		const average = computeTrackerSummary(items, now).averageScorePercent;
		const bands = buildScoreBands(items);
		return {
			now,
			counts: {
				upcoming: getRolePanelAudits(role, items, "upcoming", now).length,
				pending: getRolePanelAudits(role, items, "pending", now).length,
				completed: getRolePanelAudits(role, items, "completed", now).length,
				overdue: getRolePanelAudits(role, items, "overdue", now).length,
				inProgress: getRolePanelAudits(
					role,
					items,
					"inProgress",
					now,
					hasDealerDrafts,
				).length,
			},
			trend,
			average,
			bands,
			scoredCount: bands.reduce((sum, band) => sum + band.count, 0),
			unscored: countUnscoredAudits(items),
			hintVars: {
				items: countPendingItems(items),
				clarifications: countOpenClarifications(items),
				inReview: countInReview(items),
				score: isDealer ? toPercentText(trend.latest) : toPercentText(average),
			},
		};
	}, [items, role, isDealer]);

	const panelAudits = useMemo(
		() => getRolePanelAudits(role, items, panel, derived.now, hasDealerDrafts),
		[role, items, panel, derived.now],
	);

	const visibleAudits = useMemo(
		() => sortAudits(searchAudits(panelAudits, query), sort),
		[panelAudits, query, sort],
	);

	const shownAudits = visibleAudits.slice(0, visibleCount);
	const remainingCount = visibleAudits.length - shownAudits.length;

	const cards: PanelCard[] = [
		{
			id: "upcoming",
			label: copy.kpi.upcoming.label,
			hint: copy.kpi.upcoming.hint,
			count: derived.counts.upcoming,
			tone: "info",
			Icon: CalendarClock,
		},
		{
			id: "pending",
			label: copy.kpi.pending.label,
			hint: format(copy.kpi.pending.hint, derived.hintVars),
			count: derived.counts.pending,
			tone: "pending",
			Icon: Hourglass,
		},
		{
			id: "inProgress",
			label: copy.kpi.inProgress.label,
			hint: isMobile ? undefined : copy.kpi.inProgress.hint,
			count: derived.counts.inProgress,
			tone: "info",
			Icon: CircleDashed,
		},
		{
			id: "completed",
			label: copy.kpi.completed.label,
			// Scores are not shown on mobile.
			hint: isMobile
				? undefined
				: format(copy.kpi.completed.hint, derived.hintVars),
			count: derived.counts.completed,
			tone: "success",
			Icon: CheckCircle2,
		},
		{
			id: "overdue",
			label: copy.kpi.overdue.label,
			hint: copy.kpi.overdue.hint,
			count: derived.counts.overdue,
			tone: derived.counts.overdue > 0 ? "danger" : "default",
			Icon: AlertTriangle,
		},
	];

	// Same place as the row button: straight to what can be done or seen.
	const openAudit = (audit: DealerAuditListItem): void => {
		// Some router versions type navigate() as returning Promise<void>;
		// discard it explicitly so it is not returned from a void function.
		void navigate(
			(isDealer ? getDealerRowAction : getReviewerRowAction)(audit).to,
		);
	};

	const seeAllRoute = isDealer
		? DEALER_AUDIT_ROUTES.myAudits
		: DEALER_AUDIT_ROUTES.reviewQueue;

	/** The single button on each row. Its label depends on the role. */
	const actionFor = (
		audit: DealerAuditListItem,
	): { label: string; to: string } => {
		if (isDealer) {
			const next = getDealerRowAction(audit);
			return {
				label: dealerCycleContent.myAudits.primary[next.key],
				to: next.to,
			};
		}
		const next = getReviewerRowAction(audit);
		return {
			label: dealerCycleContent.queue.reviewer.action[next.key],
			to: next.to,
		};
	};

	// Cell renderers, shared by the table (desktop) and the tiles (mobile).

	const renderDealerName = (audit: DealerAuditListItem) => (
		<>
			<button
				type="button"
				className={NAME_BUTTON}
				onClick={() => openAudit(audit)}
			>
				{audit.dealerName}
			</button>
			{audit.location ? (
				<p className="flex min-w-0 items-center gap-1 text-xs text-fg-muted">
					<MapPin className="size-3 shrink-0" aria-hidden="true" />
					<span className="truncate" title={audit.location}>
						{audit.location}
					</span>
				</p>
			) : null}
		</>
	);

	const renderStatus = (audit: DealerAuditListItem) => (
		<Badge
			text={getAuditStatusLabel(audit.status)}
			variant={getAuditStatusBadgeVariant(audit.status)}
			withIcon
		/>
	);

	const renderDue = (audit: DealerAuditListItem) => (
		<AuditDueLabel status={audit.status} dueAt={audit.dueAt} />
	);

	const renderAction = (audit: DealerAuditListItem) => {
		const next = actionFor(audit);
		return (
			<Button
				type="button"
				text={next.label}
				appearance="standard"
				variant="outline"
				size="sm"
				onClick={() => void navigate(next.to)}
			/>
		);
	};

	const columns: SimpleTableColumn<DealerAuditListItem>[] = [
		{
			key: "dealer",
			header: content.common.columns.dealer,
			widthUnits: 3,
			render: renderDealerName,
		},
		{
			key: "period",
			header: content.common.columns.period,
			widthUnits: 2,
			render: (audit) => formatPeriodLabel(audit.period),
		},
		{
			key: "status",
			header: content.common.columns.status,
			widthUnits: 2,
			render: renderStatus,
		},
		{
			key: "due",
			header: content.common.columns.due,
			widthUnits: 2,
			render: renderDue,
		},
		{
			key: "action",
			header: content.common.actionColumn,
			align: "right",
			widthUnits: 2,
			render: renderAction,
		},
	];

	const renderTile = (audit: DealerAuditListItem) => {
		const next = actionFor(audit);
		const hasOpenClarifications = audit.openClarificationCount > 0;
		const clarificationNote = isDealer ? (
			hasOpenClarifications ? (
				<span className="font-medium text-caution-text">
					{dealerCycleContent.myAudits.reviewerRemarks} (
					{audit.openClarificationCount})
				</span>
			) : null
		) : (
			<span
				className={
					hasOpenClarifications
						? "font-medium text-caution-text"
						: "text-fg-secondary"
				}
			>
				Open clarifications: {audit.openClarificationCount}
			</span>
		);
		return (
			<li key={audit.id}>
				<AuditSummaryCard
					audit={audit}
					showScore={false}
					progressBy={isDealer ? "dealer" : "reviewer"}
					primaryAction={{
						label: next.label,
						onClick: () => void navigate(next.to),
						Icon: Play,
					}}
					note={clarificationNote}
				/>
			</li>
		);
	};

	const scoreSlices: DonutSlice[] = [
		...derived.bands.map((band) => ({
			key: band.key,
			label: adminDashboardContent.scoreDistribution.labels[band.key],
			value: band.count,
			color: SCORE_BAND_HEX[band.key],
		})),
		{
			key: "unscored",
			label: adminDashboardContent.scoreDistribution.unscored,
			value: derived.unscored,
			color: UNSCORED_HEX,
		},
	];

	const averageText = toPercentText(derived.average);

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Dashboard",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "Dashboard" },
					],
					separator: "›",
				}}
				headerText={copy.title}
			/>

			<DetailPageLayout className="mt-2">
				<DetailPageLayout.Body>
					<DetailPageLayout.Main className="flex flex-col gap-4">
						{audits.isError ? (
							<ListError
								message={audits.errorMessage}
								onRetry={() => void audits.refetch()}
							/>
						) : null}

						<MetricGrid
							variant="soft"
							className="audit-role-metrics"
							aria-label={copy.title}
						>
							{cards.map((card) => (
								<MetricCard
									key={card.id}
									label={card.label}
									value={ready ? String(card.count) : undefined}
									state={ready ? undefined : "loading"}
									description={card.hint}
									tone={card.tone}
									Icon={card.Icon}
									selected={panel === card.id}
									onClick={() => changePanel(card.id)}
								/>
							))}
						</MetricGrid>

						<Card
							variant="outlined"
							padding="default"
							title={copy.panels[panel].title}
							actions={
								<Button
									type="button"
									text={copy.seeAll}
									Icon={ArrowRight}
									iconPosition="right"
									appearance="standard"
									variant="outline"
									size="sm"
									fullWidth
									onClick={() => void navigate(seeAllRoute)}
								/>
							}
							headerClassName="pb-2"
						>
							<div className="flex flex-col gap-3">
								<div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
									<SearchInput
										value={query}
										onChange={changeQuery}
										placeholder={content.common.searchPlaceholder}
									/>
									<SelectInput
										name="sort"
										aria-label={content.common.sortLabel}
										options={SORT_OPTIONS}
										value={
											SORT_OPTIONS.find((option) => option.value === sort) ??
											null
										}
										onChange={(option) =>
											changeSort(
												(option?.value as PanelSort | undefined) ?? "due",
											)
										}
									/>
								</div>

								{audits.isLoading ? (
									<p
										role="status"
										className="py-6 text-center text-sm text-fg-secondary"
									>
										{content.common.loading}
									</p>
								) : audits.isError ? null : visibleAudits.length === 0 ? (
									<CardEmpty
										Icon={PANEL_ICON[panel]}
										align="center"
										title={
											panelAudits.length === 0
												? copy.panels[panel].empty
												: content.common.noMatch
										}
									/>
								) : (
									<>
										{showTiles ? (
											<ul
												className="grid grid-cols-1 sm:grid-cols-2 gap-2"
												aria-label={copy.panels[panel].title}
											>
												{shownAudits.map(renderTile)}
											</ul>
										) : (
											<SimpleViewTable
												data={shownAudits}
												columns={columns}
												getRowId={(audit) => audit.id}
												ariaLabel={copy.panels[panel].title}
											/>
										)}

										<div className="flex w-full flex-col gap-2 pt-1">
											<p className="text-center text-xs text-fg-secondary sm:text-left">
												{format(content.common.showing, {
													shown: shownAudits.length,
													total: visibleAudits.length,
												})}
											</p>
											{remainingCount && showTiles ? (
												<Button
													type="button"
													text={format(content.common.loadMore, {
														count: Math.min(NEXT_PAGE_ROWS, remainingCount),
													})}
													appearance="standard"
													variant="outline"
													size="sm"
													fullWidth
													onClick={() =>
														setVisibleCount((count) => count + NEXT_PAGE_ROWS)
													}
												/>
											) : null}
										</div>
									</>
								)}
							</div>
						</Card>
					</DetailPageLayout.Main>

					<DetailPageLayout.Side
						label={copy.title}
						width={SIDE_WIDTH}
						sticky={false}
						className="flex flex-col gap-4"
					>
						<div className="hidden lg:flex flex-col gap-4">
							<Card variant="outlined" padding="default">
								<AuditCalendar
									audits={items}
									loading={audits.isLoading}
									errorMessage={audits.errorMessage}
									onRetry={() => void audits.refetch()}
									onOpenAudit={openAudit}
								/>
							</Card>

							{!isDealer ? (
								<Card
									variant="outlined"
									padding="default"
									title={adminDashboardContent.scoreDistribution.title}
									actions={
										<span className="text-sm tabular-nums text-fg-secondary">
											{derived.average === null
												? DASH
												: format(
														adminDashboardContent.scoreDistribution.average,
														{
															score: averageText,
														},
													)}
										</span>
									}
								>
									<DonutChart
										slices={scoreSlices}
										centerValue={
											ready ? `${derived.scoredCount} of ${items.length}` : DASH
										}
										centerLabel={
											adminDashboardContent.scoreDistribution.centerLabel
										}
										ariaLabel={adminDashboardContent.scoreDistribution.title}
										emptyLabel={
											ready
												? adminDashboardContent.scoreDistribution.empty
												: adminDashboardContent.common.loading
										}
									/>
								</Card>
							) : null}
						</div>
					</DetailPageLayout.Side>
				</DetailPageLayout.Body>
			</DetailPageLayout>
		</PageSectionLayout>
	);
}
