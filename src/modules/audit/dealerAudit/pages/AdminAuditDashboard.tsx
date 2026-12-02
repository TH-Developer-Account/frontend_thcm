// modules/audit/dealerAudit/pages/AdminAuditDashboard.tsx
//
// Admin / audit-manager landing page. Four KPIs, a month calendar, status and
// score donuts, the next 30 days of audits and the list of audits waiting on
// someone. Counts come from the server summary. Calendar and lists are
// computed in the browser from the audit list.

import {
	AlertTriangle,
	CalendarClock,
	CheckCircle2,
	Hourglass,
	Plus,
} from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { PageHeader } from "../../../../components/ui/PageHeader";
import {
	formatCalendarDay,
	toCalendarDay,
	toDateTimeAttr,
} from "../../../../components/ui/dateRange";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { formatPercent } from "../../shared/execution/audit-execution.format";
import { useTrackerSummary } from "../cycle/hooks/useDealerCycle";
import AuditCalendar from "../dashboard/AuditCalendar";
import DonutChart, { type DonutSlice } from "../dashboard/DonutChart";
import {
	adminDashboardContent as content,
	formatDashboardText as format,
} from "../dashboard/admin-dashboard.content";
import {
	buildScoreBands,
	buildStatusMix,
	getNeedsAction,
	getUpcomingAudits,
	SCORE_BAND_HEX,
	STATUS_MIX_HEX,
} from "../dashboard/admin-dashboard.logic";
import AuditStatusBadge, {
	AuditDueLabel,
} from "../components/AuditStatusBadge";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes";
import { formatPeriodLabel } from "../dealer-audit.sla";
import type { DealerAuditListItem } from "../dealer-audit.types";
import { useAdminDashboardAudits } from "../hooks/useAdminDashboardAudits";
import { useDealerAuditSession } from "../hooks/useDealerAuditAccess";

const UPCOMING_ROWS = 5;
const NEEDS_ACTION_ROWS = 8;
const DASH = content.common.dash;

const NAME_BUTTON =
	"min-w-0 max-w-full break-words text-left font-semibold text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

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

export default function AdminAuditDashboard() {
	const navigate = useNavigate();
	const { permissions } = useDealerAuditSession();
	const summary = useTrackerSummary({
		periodType: null,
		year: null,
		quarter: null,
	});
	const audits = useAdminDashboardAudits();

	const s = summary.data;
	const listReady = !audits.isLoading && !audits.isError;

	// Derived from the list. Recomputed only when the list changes.
	const { upcoming, needsAction, scoreBands } = useMemo(() => {
		const now = new Date();
		return {
			upcoming: getUpcomingAudits(audits.items, now),
			needsAction: getNeedsAction(audits.items, now),
			scoreBands: buildScoreBands(audits.items),
		};
	}, [audits.items]);

	const openAudit = (audit: DealerAuditListItem): void => {
		// Some router versions type navigate() as returning Promise<void>;
		// discard it explicitly so it is not returned from a void function.
		void navigate(DEALER_AUDIT_ROUTES.audits.detail(audit.id));
	};

	const pendingCount = s
		? s.awaitingReview + s.clarification + s.awaitingApproval
		: null;

	const kpis = [
		{
			id: "upcoming",
			label: content.kpi.upcoming.label,
			hint: content.kpi.upcoming.hint,
			value: listReady ? String(upcoming.length) : DASH,
			Icon: CalendarClock,
			danger: false,
		},
		{
			id: "pending",
			label: content.kpi.pending.label,
			hint: content.kpi.pending.hint,
			value: pendingCount === null ? DASH : String(pendingCount),
			Icon: Hourglass,
			danger: false,
		},
		{
			id: "completed",
			label: content.kpi.completed.label,
			hint: format(content.kpi.completed.hint, {
				total: s ? s.total : DASH,
			}),
			value: s ? String(s.closed) : DASH,
			Icon: CheckCircle2,
			danger: false,
		},
		{
			id: "overdue",
			label: content.kpi.overdue.label,
			hint: content.kpi.overdue.hint,
			value: s ? String(s.overdue) : DASH,
			Icon: AlertTriangle,
			danger: (s?.overdue ?? 0) > 0,
		},
	];

	const statusSlices: DonutSlice[] = s
		? buildStatusMix(s).map((entry) => ({
				key: entry.key,
				label: content.statusMix.labels[entry.key],
				value: entry.value,
				color: STATUS_MIX_HEX[entry.key],
			}))
		: [];

	const scoredCount = scoreBands.reduce((sum, band) => sum + band.count, 0);
	const scoreSlices: DonutSlice[] = scoreBands.map((band) => ({
		key: band.key,
		label: content.scoreDistribution.labels[band.key],
		value: band.count,
		color: SCORE_BAND_HEX[band.key],
	}));

	const averageScore = s?.averageScorePercent ?? null;

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Dealer Audit",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "Dealer Audit" },
					],
					separator: "›",
				}}
				headerText={content.header.title}
				// subtitleText={content.header.subtitle}
				headerChildren={
					permissions.canCreateAudit ? (
						<div className="flex justify-end">
							<Button
								type="button"
								text={content.newCycle}
								Icon={Plus}
								appearance="standard"
								variant="brand"
								onClick={() => navigate(DEALER_AUDIT_ROUTES.cycles.create)}
							/>
						</div>
					) : null
				}
			/>

			<div className="flex flex-col gap-4">
				{summary.isError ? (
					<Alert
						variant="error"
						type="banner"
						title={content.common.summaryError}
						primaryAction={{
							label: content.common.retry,
							onClick: () => void summary.refetch(),
						}}
					/>
				) : null}

				<ul
					aria-label={content.header.title}
					className="grid grid-cols-2 gap-3 lg:grid-cols-4"
				>
					{kpis.map((kpi) => (
						<li key={kpi.id}>
							<Card
								variant="outlined"
								padding="compact"
								className={
									kpi.danger ? "border-danger-line bg-danger-bg" : undefined
								}
							>
								<div className="flex items-center justify-between gap-2">
									<span
										className={`text-sm font-medium ${
											kpi.danger ? "text-danger-text" : "text-fg-secondary"
										}`}
									>
										{kpi.label}
									</span>
									<kpi.Icon
										size={16}
										aria-hidden="true"
										className={
											kpi.danger ? "text-danger-text" : "text-fg-muted"
										}
									/>
								</div>
								<p
									className={`mt-2 text-3xl font-bold tabular-nums ${
										kpi.danger ? "text-danger-text" : "text-fg"
									}`}
								>
									{kpi.value}
								</p>
								<p className="mt-1 text-xs text-fg-secondary">{kpi.hint}</p>
							</Card>
						</li>
					))}
				</ul>

				<div className="grid gap-4 xl:grid-cols-3">
					<Card
						variant="outlined"
						padding="default"
						className="xl:col-span-2 xl:self-start"
					>
						<AuditCalendar
							audits={audits.items}
							loading={audits.isLoading}
							errorMessage={audits.errorMessage}
							onRetry={() => void audits.refetch()}
							onOpenAudit={openAudit}
						/>
					</Card>

					<div className="flex flex-col gap-4">
						<Card
							variant="outlined"
							padding="default"
							title={content.statusMix.title}
							actions={
								<span className="text-sm tabular-nums text-fg-secondary">
									{s
										? format(content.statusMix.total, { count: s.total })
										: DASH}
								</span>
							}
						>
							<DonutChart
								slices={statusSlices}
								centerValue={s ? String(s.total) : DASH}
								centerLabel={content.statusMix.centerLabel}
								ariaLabel={content.statusMix.title}
								emptyLabel={
									s ? content.statusMix.empty : content.common.loadingSummary
								}
							/>
						</Card>

						<Card
							variant="outlined"
							padding="default"
							title={content.scoreDistribution.title}
							actions={
								<span className="text-sm tabular-nums text-fg-secondary">
									{averageScore === null
										? DASH
										: format(content.scoreDistribution.average, {
												score: formatPercent(averageScore),
											})}
								</span>
							}
						>
							<DonutChart
								slices={scoreSlices}
								centerValue={listReady ? String(scoredCount) : DASH}
								centerLabel={content.scoreDistribution.centerLabel}
								ariaLabel={content.scoreDistribution.title}
								emptyLabel={
									listReady
										? content.scoreDistribution.empty
										: content.common.loading
								}
							/>
						</Card>
					</div>
				</div>

				<div className="grid gap-4 xl:grid-cols-3">
					<Card
						variant="outlined"
						padding="default"
						title={content.upcoming.title}
						className="xl:col-span-2"
					>
						{audits.isError ? (
							<ListError
								message={audits.errorMessage}
								onRetry={() => void audits.refetch()}
							/>
						) : audits.isLoading ? (
							<p
								role="status"
								className="py-6 text-center text-sm text-fg-secondary"
							>
								{content.common.loading}
							</p>
						) : upcoming.length === 0 ? (
							<p className="text-sm text-fg-secondary">
								{content.upcoming.empty}
							</p>
						) : (
							<div className="overflow-x-auto">
								<table
									aria-label={content.upcoming.tableLabel}
									className="w-full min-w-[640px] border-collapse text-left text-sm"
								>
									<thead>
										<tr className="border-b border-line text-xs font-medium text-fg-secondary">
											<th scope="col" className="py-2 pr-3">
												{content.upcoming.columns.due}
											</th>
											<th scope="col" className="py-2 pr-3">
												{content.upcoming.columns.dealer}
											</th>
											<th scope="col" className="py-2 pr-3">
												{content.upcoming.columns.period}
											</th>
											<th scope="col" className="py-2 pr-3">
												{content.upcoming.columns.status}
											</th>
											<th scope="col" className="py-2">
												{content.upcoming.columns.reviewer}
											</th>
										</tr>
									</thead>
									<tbody>
										{upcoming.slice(0, UPCOMING_ROWS).map((audit) => {
											const dueDay = toCalendarDay(audit.dueAt);
											return (
												<tr
													key={audit.id}
													className="border-b border-line align-middle last:border-0"
												>
													<td className="whitespace-nowrap py-3 pr-3">
														<time dateTime={toDateTimeAttr(dueDay)}>
															{formatCalendarDay(dueDay)}
														</time>
													</td>
													<td className="py-3 pr-3">
														<button
															type="button"
															className={NAME_BUTTON}
															onClick={() => openAudit(audit)}
														>
															{audit.dealerName}
														</button>
														<p className="truncate text-xs text-fg-muted">
															{[audit.dealerCode, audit.location]
																.filter(Boolean)
																.join(" · ")}
														</p>
													</td>
													<td className="whitespace-nowrap py-3 pr-3">
														{formatPeriodLabel(audit.period)}
													</td>
													<td className="py-3 pr-3">
														<AuditStatusBadge status={audit.status} />
													</td>
													<td className="py-3 text-fg-secondary">
														{audit.assignedReviewer?.name ??
															content.upcoming.noReviewer}
													</td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						)}
					</Card>

					<Card
						variant="outlined"
						padding="default"
						title={content.needsAction.title}
						actions={
							listReady ? (
								<span className="text-sm tabular-nums text-fg-secondary">
									{needsAction.length}
								</span>
							) : null
						}
					>
						{audits.isError ? (
							<ListError
								message={audits.errorMessage}
								onRetry={() => void audits.refetch()}
							/>
						) : audits.isLoading ? (
							<p
								role="status"
								className="py-6 text-center text-sm text-fg-secondary"
							>
								{content.common.loading}
							</p>
						) : needsAction.length === 0 ? (
							<p className="text-sm text-fg-secondary">
								{content.needsAction.empty}
							</p>
						) : (
							<>
								<ul className="divide-y divide-line">
									{needsAction.slice(0, NEEDS_ACTION_ROWS).map((audit) => (
										<li key={audit.id} className="flex flex-col gap-2 py-3">
											<div className="flex items-start justify-between gap-2">
												<button
													type="button"
													className={NAME_BUTTON}
													onClick={() => openAudit(audit)}
												>
													{audit.dealerName}
												</button>
												<AuditStatusBadge status={audit.status} />
											</div>
											<p className="text-xs text-fg-secondary">
												{formatPeriodLabel(audit.period)}
											</p>
											<AuditDueLabel
												status={audit.status}
												dueAt={audit.dueAt}
											/>
										</li>
									))}
								</ul>
								{needsAction.length > NEEDS_ACTION_ROWS ? (
									<p className="pt-2 text-xs text-fg-secondary">
										{format(content.needsAction.showing, {
											shown: NEEDS_ACTION_ROWS,
											total: needsAction.length,
										})}
									</p>
								) : null}
							</>
						)}
					</Card>
				</div>
			</div>
		</PageSectionLayout>
	);
}
