// modules/audit/dealerAudit/dashboard/components/AuditCalendar.tsx
//
// Compact month grid of audits by due date. Monday-first. A day with audits
// shows coloured dots; clicking it lists that day's audits below the grid.
// Today starts selected. The month cursor is owned by this component.

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";

import { Alert } from "../../../../components/common/Alert";
import { getAuditStatusLabel } from "../utils/dealer-audit.status.ts";
import type { DealerAuditListItem } from "../types/dealer-audit.types.ts";
import {
	adminDashboardContent as content,
	formatDashboardText as format,
	type DashboardTone,
} from "../content/admin-dashboard.content.ts";
import {
	buildMonthWeeks,
	formatMonthTitle,
	getStatusTone,
	groupByDueDay,
	localDayKey,
	TONE_HEX,
} from "../utils/admin-dashboard.logic.ts";

const MAX_DOTS_PER_DAY = 3;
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
	"inline-flex size-8 items-center justify-center rounded-md border border-line-strong bg-surface text-fg-label hover:border-accent hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const TODAY_BUTTON =
	"inline-flex h-8 items-center rounded-md border border-line-strong bg-surface px-2.5 text-xs font-semibold text-fg-label hover:border-accent hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const DAY_BUTTON =
	"flex w-full flex-col items-center gap-0.5 rounded-md py-1 hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus";
const AUDIT_ROW =
	"flex w-full items-center justify-between gap-2 rounded-md border-l-[3px] px-2.5 py-2 text-left text-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus";

/** "Tue, 2 Dec" for a local YYYY-MM-DD key. Display only. */
export const dayLabel = (key: string): string => {
	const [year, month, day] = key.split("-").map(Number);
	return new Intl.DateTimeFormat(undefined, {
		weekday: "short",
		day: "numeric",
		month: "short",
	}).format(new Date(year, month - 1, day));
};

interface AuditCalendarProps {
	audits: readonly DealerAuditListItem[];
	loading: boolean;
	errorMessage: string | null;
	onRetry: () => void;
	onOpenAudit: (audit: DealerAuditListItem) => void;
	/** Controlled selected day (YYYY-MM-DD). Omit to let the calendar own it. */
	selectedKey?: string;
	onSelectDay?: (key: string) => void;
	/** Show the selected day's audit list under the grid. */
	showDayList?: boolean;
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
	selectedKey,
	onSelectDay,
	showDayList = true,
}: AuditCalendarProps) {
	const [cursor, setCursor] = useState<MonthCursor>(() =>
		cursorForDate(new Date()),
	);
	const [ownKey, setOwnKey] = useState<string>(() => localDayKey(new Date()));
	const activeKey = selectedKey ?? ownKey;
	const pickDay = (key: string): void => {
		setOwnKey(key);
		onSelectDay?.(key);
	};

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
	const selectedAudits = groups.get(activeKey) ?? [];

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

	const goToToday = (): void => {
		setCursor(cursorForDate(new Date()));
		pickDay(localDayKey(new Date()));
	};

	return (
		<div className="flex flex-col gap-3">
			<div className="flex items-center justify-between gap-2">
				<h3 className="text-base font-semibold text-fg">{monthTitle}</h3>
				<div className="flex items-center gap-1.5">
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
				<table
					aria-label={`${content.calendar.title}: ${monthTitle}`}
					className="w-full table-fixed border-collapse text-center text-sm"
				>
					<thead>
						<tr>
							{content.calendar.weekdays.map((weekday) => (
								<th
									key={weekday}
									scope="col"
									className="pb-1 text-xs font-medium text-fg-secondary"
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
									const dotTones = [
										...new Set(
											dayAudits.map((audit) => getStatusTone(audit, now)),
										),
									].slice(0, MAX_DOTS_PER_DAY);
									const selected = day.key === activeKey;

									const numberClass = [
										"flex size-8 items-center justify-center rounded-full text-sm",
										day.isToday
											? "bg-accent font-semibold text-fg-inverse"
											: day.inMonth
												? "font-medium text-fg"
												: "text-fg-muted",
										selected && !day.isToday ? "ring-2 ring-accent" : "",
									].join(" ");

									const inner = (
										<>
											<span
												className={numberClass}
												aria-current={day.isToday ? "date" : undefined}
											>
												{day.dayOfMonth}
											</span>
											<span className="flex h-1.5 items-center justify-center gap-0.5">
												{dotTones.map((tone) => (
													<span
														key={tone}
														aria-hidden="true"
														className="size-1.5 rounded-full"
														style={{ backgroundColor: TONE_HEX[tone] }}
													/>
												))}
											</span>
										</>
									);

									return (
										<td key={day.key} className="p-0.5">
											{dayAudits.length > 0 ? (
												<button
													type="button"
													className={DAY_BUTTON}
													aria-pressed={selected}
													aria-label={format(content.calendar.dayAria, {
														date: dayLabel(day.key),
														count: dayAudits.length,
													})}
													onClick={() => pickDay(day.key)}
												>
													{inner}
												</button>
											) : (
												<div className="flex w-full flex-col items-center gap-0.5 py-1">
													{inner}
												</div>
											)}
										</td>
									);
								})}
							</tr>
						))}
					</tbody>
				</table>
			)}

			{!loading && !errorMessage && !hasAuditsThisMonth ? (
				<p className="text-sm text-fg-secondary">{content.calendar.empty}</p>
			) : null}

			{showDayList && !loading && !errorMessage ? (
				<section className="border-t border-line pt-3">
					<h4 className="text-sm font-semibold text-fg">
						{dayLabel(activeKey)}
					</h4>
					{selectedAudits.length === 0 ? (
						<p className="mt-2 text-sm text-fg-secondary">
							{content.calendar.dayEmpty}
						</p>
					) : (
						<ul className="mt-2 flex flex-col gap-1.5">
							{selectedAudits.map((audit) => {
								const tone = getStatusTone(audit, now);
								return (
									<li key={audit.id}>
										<button
											type="button"
											className={AUDIT_ROW}
											style={{
												borderLeftColor: TONE_HEX[tone],
												backgroundColor: `${TONE_HEX[tone]}0d`,
											}}
											onClick={() => onOpenAudit(audit)}
										>
											<span className="truncate font-medium text-fg">
												{audit.dealerName}
											</span>
											<span className="shrink-0 text-xs text-fg-secondary">
												{getAuditStatusLabel(audit.status)}
											</span>
										</button>
									</li>
								);
							})}
						</ul>
					)}
				</section>
			) : null}

			<ul
				aria-label={`${content.calendar.title} legend`}
				className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-fg-secondary"
			>
				{LEGEND_ORDER.map((tone) => (
					<li key={tone} className="inline-flex items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-2 rounded-full"
							style={{ backgroundColor: TONE_HEX[tone] }}
						/>
						{content.calendar.legend[tone]}
					</li>
				))}
			</ul>
		</div>
	);
}
