// modules/audit/dealerAudit/dashboard/components/AuditCalendar.tsx
//
// Month grid of audits by due date. Monday-first. Each day shows up to two
// audit chips, then a "+N more" label. Chips are buttons that open the audit.
// The month cursor starts at today's month and is owned by this component.

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";

import { Alert } from "../../../../components/common/Alert";
import {
	formatCalendarDay,
	toCalendarDay,
} from "../../../../components/ui/dateRange";
import { getAuditStatusLabel } from "../dealer-audit.status";
import type { DealerAuditListItem } from "../dealer-audit.types";
import {
	adminDashboardContent as content,
	formatDashboardText as format,
	type DashboardTone,
} from "./admin-dashboard.content";
import {
	buildMonthWeeks,
	formatMonthTitle,
	getStatusTone,
	groupByDueDay,
	localDayKey,
	TONE_HEX,
} from "./admin-dashboard.logic";

const MAX_CHIPS_PER_DAY = 2;
const LEGEND_ORDER: readonly DashboardTone[] = [
	"notStarted",
	"inProgress",
	"review",
	"clarification",
	"completed",
	"overdue",
	"neutral",
];

const NAV_BUTTON =
	"inline-flex size-9 items-center justify-center rounded-md border border-line-strong bg-surface text-fg-label hover:border-accent hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const TODAY_BUTTON =
	"inline-flex min-h-9 items-center rounded-md border border-line-strong bg-surface px-3 text-sm font-semibold text-fg-label hover:border-accent hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const CHIP =
	"mt-1 block w-full truncate rounded-sm px-1.5 py-0.5 text-left text-[11px] font-medium text-fg hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus";

const chipStyle = (tone: DashboardTone): CSSProperties => ({
	backgroundColor: `${TONE_HEX[tone]}1f`,
	borderLeft: `3px solid ${TONE_HEX[tone]}`,
});

interface AuditCalendarProps {
	audits: readonly DealerAuditListItem[];
	loading: boolean;
	errorMessage: string | null;
	onRetry: () => void;
	onOpenAudit: (audit: DealerAuditListItem) => void;
}

interface MonthCursor {
	year: number;
	month: number;
}

const cursorForDate = (date: Date): MonthCursor => ({
	year: date.getFullYear(),
	month: date.getMonth(),
});

export default function AuditCalendar({
	audits,
	loading,
	errorMessage,
	onRetry,
	onOpenAudit,
}: AuditCalendarProps) {
	const [cursor, setCursor] = useState<MonthCursor>(() =>
		cursorForDate(new Date()),
	);

	const now = new Date();
	const todayKey = localDayKey(now);
	const weeks = useMemo(
		() => buildMonthWeeks(cursor.year, cursor.month, todayKey),
		[cursor.year, cursor.month, todayKey],
	);
	const groups = useMemo(() => groupByDueDay(audits), [audits]);

	const monthTitle = formatMonthTitle(cursor.year, cursor.month);
	const hasAuditsThisMonth = weeks.some((week) =>
		week.some((day) => day.inMonth && (groups.get(day.key)?.length ?? 0) > 0),
	);

	const shiftMonth = (delta: number): void =>
		setCursor((current) => {
			const shifted = new Date(
				Date.UTC(current.year, current.month + delta, 1),
			);
			return {
				year: shifted.getUTCFullYear(),
				month: shifted.getUTCMonth(),
			};
		});

	const goToToday = (): void => setCursor(cursorForDate(new Date()));

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h3 className="text-lg font-semibold text-fg">{monthTitle}</h3>
				<div className="flex items-center gap-2">
					<button
						type="button"
						aria-label={content.calendar.previous}
						className={NAV_BUTTON}
						onClick={() => shiftMonth(-1)}
					>
						<ChevronLeft size={16} aria-hidden="true" />
					</button>
					<button type="button" className={TODAY_BUTTON} onClick={goToToday}>
						{content.calendar.today}
					</button>
					<button
						type="button"
						aria-label={content.calendar.next}
						className={NAV_BUTTON}
						onClick={() => shiftMonth(1)}
					>
						<ChevronRight size={16} aria-hidden="true" />
					</button>
				</div>
			</div>

			{errorMessage ? (
				<Alert
					variant="error"
					type="banner"
					title={content.common.listError}
					description={errorMessage}
					primaryAction={{ label: content.common.retry, onClick: onRetry }}
				/>
			) : null}

			{loading ? (
				<p role="status" className="py-6 text-center text-sm text-fg-secondary">
					{content.common.loading}
				</p>
			) : (
				<div className="overflow-x-auto">
					<table
						aria-label={`${content.calendar.title}: ${monthTitle}`}
						className="w-full min-w-[560px] table-fixed border-collapse text-left text-xs"
					>
						<thead>
							<tr>
								{content.calendar.weekdays.map((weekday) => (
									<th
										key={weekday}
										scope="col"
										className="border-b border-line px-1 py-2 text-center font-medium text-fg-secondary"
									>
										{weekday}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{weeks.map((week) => (
								<tr key={week[0].key}>
									{week.map((day) => {
										const dayAudits = day.inMonth
											? (groups.get(day.key) ?? [])
											: [];
										const shown = dayAudits.slice(0, MAX_CHIPS_PER_DAY);
										const hidden = dayAudits.length - shown.length;

										return (
											<td
												key={day.key}
												className={` h-20 border-b border-r border-line p-1 align-top ${
													day.inMonth ? "bg-surface" : "bg-surface-muted"
												}`}
											>
												<time
													dateTime={day.key}
													aria-current={day.isToday ? "date" : undefined}
													className={
														day.isToday
															? "inline-flex size-6 items-center justify-center rounded-full bg-accent font-semibold text-fg-inverse"
															: day.inMonth
																? "inline-flex size-6 items-center justify-center font-medium text-fg"
																: "inline-flex size-6 items-center justify-center text-fg-muted"
													}
												>
													{day.dayOfMonth}
												</time>

												{shown.map((audit) => {
													const tone = getStatusTone(audit, now);
													const status = getAuditStatusLabel(audit.status);
													const date = formatCalendarDay(
														toCalendarDay(audit.dueAt),
													);
													return (
														<button
															key={audit.id}
															type="button"
															className={CHIP}
															style={chipStyle(tone)}
															aria-label={format(content.calendar.chipLabel, {
																dealer: audit.dealerName,
																status,
																date,
															})}
															title={audit.dealerName}
															onClick={() => onOpenAudit(audit)}
														>
															{audit.dealerCode ?? audit.dealerName}
														</button>
													);
												})}

												{hidden > 0 ? (
													<span className="mt-1 block text-[11px] text-fg-secondary">
														{format(content.calendar.more, { count: hidden })}
													</span>
												) : null}
											</td>
										);
									})}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}

			{!loading && !errorMessage && !hasAuditsThisMonth ? (
				<p className="text-sm text-fg-secondary">{content.calendar.empty}</p>
			) : null}

			<ul
				aria-label={`${content.calendar.title} legend`}
				className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-fg-secondary"
			>
				{LEGEND_ORDER.map((tone) => (
					<li key={tone} className="inline-flex items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-2.5 rounded-sm"
							style={{ backgroundColor: TONE_HEX[tone] }}
						/>
						{content.calendar.legend[tone]}
					</li>
				))}
			</ul>
		</div>
	);
}
