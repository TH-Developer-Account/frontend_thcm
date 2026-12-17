// modules/audit/dealerAudit/components/DealerAuditWorkspace.tsx
//
// The dealer's screen for one audit.
//   Wide screens  summary bar, parameter list on the left, answer on the right.
//   Phones        opens straight on a parameter; swipe left / right to move.
//                 The full list is a dialog that opens only when asked.
// Nothing is sent while answering; everything goes on Review & submit.
// Footer: Cancel / Previous, then Next / Review & submit.
// Reviewer scores and workflow history are never shown to a dealer.

import {
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	FileText,
	Send,
	type LucideIcon,
} from "lucide-react";
import {
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
	type ReactNode,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { Modal } from "../../../../components/common/Modal";
import { SearchInput } from "../../../../components/forms/SearchInput";
import { FilterTabs } from "../../../../components/ui/FilterTabs";
import PageNavigation from "../../../../components/ui/PageNavigation/PageNavigation";
import {
	formatAuditDate,
	formatDaysDistance,
} from "../../shared/execution/audit-execution.format.ts";
import type {
	AuditChecklistItem,
	AuditChecklistSection,
	AuditReminder,
} from "../../shared/execution/audit-execution.types.ts";
import {
	calculateSelfTotals,
	flattenChecklistItems,
	formatScore,
	getChecklistProgress,
	getEvidenceLimits,
	isChecklistItemComplete,
	isItemClarificationOpen,
} from "../../shared/execution/audit-execution.utils.ts";
import AuditReminderBanner from "../../shared/execution/components/AuditReminderBanner";
import SelfAssessmentAnswerPanel from "../../shared/execution/components/SelfAssessmentAnswerPanel";
import SelfAssessmentForm from "../../shared/execution/components/SelfAssessmentForm";
import { useSwipeNavigation } from "../../shared/execution/hooks/useSwipeNavigation";
import {
	dealerAuditContent as content,
	formatDealerAuditMessage as format,
} from "../content/dealer-audit.content.ts";
import { dealerCycleContent } from "../content/dealer-cycle.content.ts";
import { DEALER_AUDIT_ROUTES } from "../dealer-audit.routes.ts";
import {
	clearAuditDrafts,
	hasDealerDrafts,
	useChecklistItemDraft,
	useDealerDraftSections,
} from "../hooks/useChecklistItemDraft";
import { useEvidenceUploader } from "../hooks/useEvidenceUploader";
import { DealerClarificationPanel } from "../pages/DealerAuditChecklistItemPage";
import { DiscardChangesDialog, ItemStepFooter } from "./AuditWorkflowActions";
import type {
	DealerAudit,
	DealerAuditChecklistItem,
} from "../types/dealer-audit.types.ts";
import type { DealerAuditPermissions } from "../utils/dealer-audit.permissions.ts";
import {
	formatPeriodLabel,
	getCalendarDaysUntil,
} from "../utils/dealer-audit.sla.ts";
import {
	getAuditStatusLabel,
	getAuditWaitingOn,
	isClarificationStatus,
	isDealerSubmittableStatus,
	isSlaTrackedStatus,
} from "../utils/dealer-audit.status.ts";

const text = content.ui.dealerWorkspace;
const viewText = content.ui.adminView;
const detailText = content.ui.detail;
const actionText = dealerCycleContent.myAudits.primary;
const stepText = dealerCycleContent.stepper;

/** Two panes need this much room; below it the phone layout is used. */
const WIDE_QUERY = "(min-width: 1024px)";

const subscribeWide = (onChange: () => void) => {
	const media = window.matchMedia(WIDE_QUERY);
	media.addEventListener("change", onChange);
	return () => media.removeEventListener("change", onChange);
};
const getWide = () => window.matchMedia(WIDE_QUERY).matches;

/** Flagged by the reviewer and no reply written yet. */
const needsReply = (item: AuditChecklistItem): boolean =>
	isItemClarificationOpen(item) && !item.clarification?.response?.trim();

/** Still needs the dealer. */
const needsAnswer = (item: AuditChecklistItem): boolean =>
	!isChecklistItemComplete(item) || needsReply(item);

const matchesSearch = (
	item: AuditChecklistItem,
	number: number,
	term: string,
): boolean =>
	!term ||
	`${number}. ${item.title} ${item.sectionName}`.toLowerCase().includes(term);

// ── One answer (shared by the wide and phone screens) ─────────────────

function useAnswer(
	auditId: string,
	item: DealerAuditChecklistItem,
	isClarifying: boolean,
) {
	const draft = useChecklistItemDraft({ auditId, item });
	const uploader = useEvidenceUploader({
		evidence: draft.values.evidence,
		updateEvidence: draft.updateEvidence,
		maxCount: getEvidenceLimits(item).max,
		keepStored: isClarifying,
	});
	return { draft, uploader };
}

// ── Answer pane (wide screens) ────────────────────────────────────────

interface ParameterProps {
	audit: DealerAudit;
	/** The server copy; unsent changes are applied by the draft hook. */
	item: DealerAuditChecklistItem;
	number: number;
	total: number;
	previousId: string | null;
	nextId: string | null;
	editable: boolean;
	permissions: DealerAuditPermissions;
	/** Cancel / Previous and Next / Review & submit. */
	footer: ReactNode;
	onShow: (itemId: string) => void;
}

/** Previous / next arrows above the parameter. */
function ItemArrows({
	previousId,
	nextId,
	onShow,
}: Pick<ParameterProps, "previousId" | "nextId" | "onShow">) {
	const arrow = (target: string | null, label: string, Icon: LucideIcon) => (
		<Button
			type="button"
			appearance="icon"
			variant="secondary"
			Icon={Icon}
			aria-label={label}
			disabled={!target}
			onClick={() => {
				if (target) onShow(target);
			}}
		/>
	);
	return (
		<div className="flex shrink-0 gap-2">
			{arrow(previousId, text.previous, ChevronLeft)}
			{arrow(nextId, text.next, ChevronRight)}
		</div>
	);
}

function AnswerPane({
	audit,
	item,
	number,
	total,
	previousId,
	nextId,
	editable,
	permissions,
	footer,
	onShow,
}: ParameterProps) {
	const isClarifying = isClarificationStatus(audit.status);
	const { draft, uploader } = useAnswer(audit.id, item, isClarifying);
	const showClarification =
		item.clarification !== null && permissions.canRespondToClarification;

	return (
		<section className="dealer-ws-panel dealer-ws-detail">
			<div className="flex items-start gap-3">
				<div className="min-w-0 flex-1">
					<p className="text-xs font-semibold text-accent-text">
						{format(text.position, {
							section: item.sectionName,
							index: number,
							total,
						})}
					</p>
					<h2 className="break-words text-lg font-semibold text-fg">
						{number}. {item.title}
					</h2>
					{item.guidance ? (
						<p className="whitespace-pre-wrap break-words text-sm text-fg-secondary">
							{item.guidance}
						</p>
					) : null}
					{item.criteria.length > 0 ? (
						<ul
							aria-label={text.criteria}
							className="mt-2 list-disc pl-5 text-sm text-fg-secondary"
						>
							{item.criteria.map((criterion) => (
								<li key={criterion}>{criterion}</li>
							))}
						</ul>
					) : null}
				</div>
				<ItemArrows previousId={previousId} nextId={nextId} onShow={onShow} />
			</div>

			{showClarification ? (
				<DealerClarificationPanel auditId={audit.id} item={item} canRespond />
			) : null}

			{editable ? (
				<SelfAssessmentForm
					item={item}
					draft={draft}
					uploader={uploader}
					editable
					layout="photoFirst"
					deferredUpload
					answerLocked={isClarifying}
				/>
			) : (
				<SelfAssessmentAnswerPanel item={item} />
			)}

			<div className="dealer-ws-detail-footer">{footer}</div>
		</section>
	);
}

// ── Parameter screen (phones) ─────────────────────────────────────────

interface ParameterScreenProps extends ParameterProps {
	completed: number;
	/** Status and deadline messages shown above the parameter. */
	notices: ReactNode;
	onOpenList: () => void;
}

function ParameterScreen({
	audit,
	item,
	number,
	total,
	completed,
	previousId,
	nextId,
	editable,
	permissions,
	notices,
	footer,
	onShow,
	onOpenList,
}: ParameterScreenProps) {
	const topRef = useRef<HTMLElement>(null);
	const isClarifying = isClarificationStatus(audit.status);
	const { draft, uploader } = useAnswer(audit.id, item, isClarifying);

	// Remounted for every parameter, so each one starts at the top.
	useEffect(() => {
		topRef.current?.scrollIntoView({ block: "start" });
	}, []);

	const swipe = useSwipeNavigation({
		disabled: false,
		onNext: () => {
			if (nextId) onShow(nextId);
		},
		onPrevious: () => {
			if (previousId) onShow(previousId);
		},
	});

	return (
		<>
			<header ref={topRef} className="flex items-center gap-2">
				<PageNavigation
					variant="button"
					direction="back"
					ariaLabel={text.back}
					to={DEALER_AUDIT_ROUTES.myAudits}
				/>
				<button
					type="button"
					className="dealer-ws-position"
					aria-haspopup="dialog"
					title={text.openList}
					onClick={onOpenList}
				>
					<span className="flex items-center gap-1 text-base font-semibold text-fg">
						{format(text.itemOf, { index: number, total })}
						<ChevronDown className="size-4" aria-hidden="true" />
					</span>
					<span className="block truncate text-xs text-fg-secondary">
						{item.sectionName}
					</span>
					<span className="sr-only">{text.openList}</span>
				</button>
				<ItemArrows previousId={previousId} nextId={nextId} onShow={onShow} />
			</header>

			<div className="audit-stack dealer-ws-pad-footer" {...swipe}>
				<Card variant="outlined" padding="compact">
					<div className="mb-2 flex justify-between gap-2 text-xs">
						<span className="font-semibold text-fg">{text.progress}</span>
						<span className="tabular-nums text-fg-secondary">
							{format(text.countOf, { count: completed, total })}
						</span>
					</div>
					<ProgressBar percent={total ? (completed / total) * 100 : 0} />
				</Card>

				{notices}

				<Card variant="outlined" padding="default">
					<p className="mb-2 flex flex-wrap items-center gap-2 text-xs">
						<span className="dealer-ws-chip">{item.sectionName}</span>
						<span className="text-fg-secondary">
							{format(text.itemNumber, { index: number })}
						</span>
					</p>
					<h2 className="break-words text-lg font-semibold text-fg">
						{item.title}
					</h2>
					{item.guidance ? (
						<p className="mt-1 whitespace-pre-wrap break-words text-sm text-fg-secondary">
							<strong className="text-fg">{text.parameter} </strong>
							{item.guidance}
						</p>
					) : null}
				</Card>

				{item.clarification !== null &&
				permissions.canRespondToClarification ? (
					<DealerClarificationPanel auditId={audit.id} item={item} canRespond />
				) : null}

				{item.criteria.length > 0 ? (
					<Card
						variant="outlined"
						accordion
						titleAs="h3"
						className="audit-accordion"
						title={text.criteria}
					>
						<ul className="list-disc space-y-1 pl-5 text-sm text-fg">
							{item.criteria.map((criterion) => (
								<li key={criterion} className="break-words">
									{criterion}
								</li>
							))}
						</ul>
					</Card>
				) : null}

				{editable ? (
					<SelfAssessmentForm
						item={item}
						draft={draft}
						uploader={uploader}
						editable
						layout="cards"
						deferredUpload
						answerLocked={isClarifying}
					/>
				) : (
					<Card variant="outlined" title={text.yourAnswer} padding="default">
						<SelfAssessmentAnswerPanel item={item} />
					</Card>
				)}
			</div>

			<div className="audit-sticky-footer">
				<div className="audit-sticky-footer-inner">{footer}</div>
			</div>
		</>
	);
}

function ProgressBar({ percent }: { percent: number }) {
	return (
		<div
			className="dealer-ws-bar"
			role="progressbar"
			aria-label={text.progress}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(percent)}
		>
			<span style={{ width: `${percent}%` }} />
		</div>
	);
}

// ── Workspace ─────────────────────────────────────────────────────────

interface DealerAuditWorkspaceProps {
	audit: DealerAudit;
	permissions: DealerAuditPermissions;
	sections: readonly AuditChecklistSection[];
	reminders: readonly AuditReminder[];
}

type ListFilter = "ALL" | "PENDING" | "DONE";

export default function DealerAuditWorkspace({
	audit,
	permissions,
	sections,
	reminders,
}: DealerAuditWorkspaceProps) {
	const navigate = useNavigate();
	const isWide = useSyncExternalStore(subscribeWide, getWide, () => true);
	// The open parameter lives in the URL, so refresh and Back keep the place.
	const [params, setParams] = useSearchParams();
	const [search, setSearch] = useState("");
	const [pendingOnly, setPendingOnly] = useState(false);
	const [filter, setFilter] = useState<ListFilter>("ALL");
	const [isListOpen, setIsListOpen] = useState(false);
	const [isDiscardOpen, setIsDiscardOpen] = useState(false);

	// `items` include unsent changes; `serverItems` is what the editor starts from.
	const draftSections = useDealerDraftSections(audit.id, sections);
	const items = useMemo(
		() => flattenChecklistItems(draftSections) as DealerAuditChecklistItem[],
		[draftSections],
	);
	const serverItems = useMemo(
		() =>
			new Map(
				(flattenChecklistItems(sections) as DealerAuditChecklistItem[]).map(
					(item) => [item.id, item],
				),
			),
		[sections],
	);
	const numbers = useMemo(
		() => new Map(items.map((item, index) => [item.id, index + 1])),
		[items],
	);

	const isClarifying = isClarificationStatus(audit.status);
	const progress = getChecklistProgress(items);
	const totals = calculateSelfTotals(items);
	const pendingCount = items.filter(needsAnswer).length;
	const unrepliedCount = items.filter(needsReply).length;
	const term = search.trim().toLowerCase();

	/** During a clarification only the flagged parameters can be changed. */
	const isOpenForDealer = (item: AuditChecklistItem): boolean =>
		isClarifying ? needsReply(item) : needsAnswer(item);

	const selectedIndex = (() => {
		const fromUrl = items.findIndex((item) => item.id === params.get("item"));
		if (fromUrl >= 0) return fromUrl;
		return Math.max(0, items.findIndex(isOpenForDealer));
	})();
	const selected = items[selectedIndex];
	const selectedId = selected?.id;

	// Pin the first choice so saving an answer doesn't jump to another one.
	useEffect(() => {
		if (!selectedId || params.get("item") === selectedId) return;
		setParams({ item: selectedId }, { replace: true });
	}, [params, selectedId, setParams]);

	const show = (itemId: string) =>
		setParams({ item: itemId }, { replace: true });
	const submit = () =>
		void navigate(DEALER_AUDIT_ROUTES.audits.submit(audit.id));

	// ── What to say and do next ──────────────────────────────────────

	const remaining = isClarifying ? unrepliedCount : pendingCount;
	const headline = isDealerSubmittableStatus(audit.status)
		? remaining > 0
			? format(isClarifying ? text.fixFlagged : text.answerMore, {
					count: remaining,
				})
			: text.allDone
		: getAuditWaitingOn(audit.status) !== null
			? text.submitted
			: getAuditStatusLabel(audit.status);

	const days = isSlaTrackedStatus(audit.status)
		? getCalendarDaysUntil(audit.dueAt)
		: null;
	let due = "";
	if (days !== null) {
		const distance = formatDaysDistance(days);
		const label =
			days < 0
				? format(viewText.overdueBy, { distance })
				: days === 0
					? viewText.dueToday
					: days === 1
						? viewText.dueTomorrow
						: format(viewText.dueIn, { distance });
		due = `${label.charAt(0).toUpperCase()}${label.slice(1)}, ${formatAuditDate(audit.dueAt)}`;
	}

	const reviewLabel =
		remaining > 0
			? format(stepText.reviewLeft, { count: remaining })
			: stepText.review;

	const primaryAction = permissions.canSubmitSelfAssessment ? (
		<Button
			type="button"
			text={reviewLabel}
			Icon={Send}
			appearance="standard"
			variant="brand"
			size="lg"
			disabled={items.length === 0}
			onClick={submit}
		/>
	) : permissions.canDownloadReport ? (
		<Button
			type="button"
			text={actionText.viewReport}
			Icon={FileText}
			appearance="standard"
			variant="brand"
			size="lg"
			onClick={() => void navigate(DEALER_AUDIT_ROUTES.audits.report(audit.id))}
		/>
	) : null;

	const autoFinalized =
		audit.finalScoreSource === "SELF_AUTO" ? (
			<Alert
				type="banner"
				variant="warning"
				title={detailText.autoFinalizedTitle}
				description={detailText.autoFinalizedDescription}
			/>
		) : null;

	const empty = (
		<p className="p-4 text-center text-sm text-fg-secondary" role="status">
			{items.length === 0 ? text.noParameters : text.noMatches}
		</p>
	);

	// During a clarification the buttons step through the flagged parameters.
	const flagged = isClarifying ? items.filter(isItemClarificationOpen) : [];
	const steps = flagged.some((item) => item.id === selectedId)
		? flagged
		: items;
	const stepIndex = steps.findIndex((item) => item.id === selectedId);
	const previousId = steps[stepIndex - 1]?.id ?? null;
	const nextId = steps[stepIndex + 1]?.id ?? null;

	const editable =
		selected !== undefined &&
		permissions.canEditSelfAssessment &&
		(!isClarifying || isItemClarificationOpen(selected));

	const leaveAudit = () => void navigate(DEALER_AUDIT_ROUTES.myAudits);
	const footer = (
		<ItemStepFooter
			onPrevious={previousId ? () => show(previousId) : null}
			onNext={nextId ? () => show(nextId) : null}
			onCancel={() =>
				hasDealerDrafts(audit.id) ? setIsDiscardOpen(true) : leaveAudit()
			}
			onReview={
				permissions.canSubmitSelfAssessment
					? submit
					: () => void navigate(DEALER_AUDIT_ROUTES.audits.status(audit.id))
			}
			reviewLabel={
				permissions.canSubmitSelfAssessment
					? stepText.review
					: stepText.viewStatus
			}
			hint={hasDealerDrafts(audit.id) ? stepText.unsent : null}
		/>
	);
	const discardDialog = (
		<DiscardChangesDialog
			open={isDiscardOpen}
			onClose={() => setIsDiscardOpen(false)}
			onDiscard={() => {
				clearAuditDrafts(audit.id);
				leaveAudit();
			}}
		/>
	);
	const editorItem = selected ? serverItems.get(selected.id) : undefined;

	const periodNotices = (
		<>
			{autoFinalized}
			<AuditReminderBanner
				reminders={reminders.filter((reminder) =>
					reminder.id.startsWith("period-"),
				)}
			/>
		</>
	);

	/** One list row, used by the side list and the phone dialog. */
	const renderRow = (item: DealerAuditChecklistItem, onPick: () => void) => {
		const isFlagged = needsReply(item);
		return (
			<li key={item.id}>
				<button
					type="button"
					className="dealer-ws-row"
					aria-current={item.id === selectedId}
					onClick={onPick}
				>
					<span
						className={`dealer-ws-number ${needsAnswer(item) ? "" : "is-done"}`}
					>
						{numbers.get(item.id)}
					</span>
					<span className="min-w-0 flex-1">
						<span className="block break-words text-sm font-semibold text-fg">
							{item.title}
						</span>
						<span
							className={`block text-xs ${isFlagged ? "text-caution-text" : "text-fg-secondary"}`}
						>
							{item.sectionName} ·{" "}
							{isFlagged
								? text.flagged
								: isChecklistItemComplete(item)
									? text.done
									: text.pending}
						</span>
					</span>
					{item.isScored ? (
						<span className="shrink-0 text-sm font-semibold tabular-nums text-fg">
							{formatScore(item.self.score, item.maxScore)}
						</span>
					) : null}
				</button>
			</li>
		);
	};

	// ── Wide screens ─────────────────────────────────────────────────

	if (isWide) {
		const rows = items.filter(
			(item) =>
				(!pendingOnly || needsAnswer(item)) &&
				matchesSearch(item, numbers.get(item.id) ?? 0, term),
		);
		return (
			<div className="audit-stack">
				<PageNavigation
					variant="breadcrumbs"
					ariaLabel={detailText.breadcrumbLabel}
					breadcrumbs={[
						{
							label: detailText.crumbMyAudits,
							href: DEALER_AUDIT_ROUTES.myAudits,
						},
						{ label: formatPeriodLabel(audit.period) },
					]}
					separator="›"
				/>

				<div className="dealer-ws-panel dealer-ws-summary">
					<div className="min-w-0 flex-1 space-y-2">
						<div>
							<h1 className="text-xl font-semibold text-fg">{headline}</h1>
							<p
								className={`text-sm font-medium ${
									days !== null && days <= 1
										? "text-danger-text"
										: "text-fg-secondary"
								}`}
							>
								{[due, audit.auditNumber].filter(Boolean).join(" · ")}
							</p>
						</div>
						<ProgressBar percent={progress.percent} />
					</div>
					<div className="text-center">
						<p className="text-xl font-semibold tabular-nums text-fg">
							{totals.obtained}/{totals.max}
						</p>
						<p className="text-xs text-fg-secondary">{text.yourScore}</p>
					</div>
					{primaryAction}
				</div>

				{periodNotices}

				<div className="dealer-ws-columns">
					<nav
						className="dealer-ws-panel dealer-ws-nav"
						aria-label={text.listLabel}
					>
						<div className="space-y-2 p-3">
							<SearchInput
								value={search}
								onChange={setSearch}
								placeholder={text.searchPlaceholder}
								containerClassName="w-full"
							/>
							<Button
								type="button"
								text={
									pendingOnly
										? text.showAll
										: format(text.pendingOnly, { count: pendingCount })
								}
								appearance="standard"
								variant="outline"
								fullWidth
								aria-pressed={pendingOnly}
								onClick={() => setPendingOnly((value) => !value)}
							/>
						</div>
						<ul className="dealer-ws-list">
							{rows.map((item) => renderRow(item, () => show(item.id)))}
						</ul>
						{rows.length === 0 ? empty : null}
					</nav>

					{editorItem ? (
						<AnswerPane
							// Each parameter gets its own screen state.
							key={editorItem.id}
							audit={audit}
							item={editorItem}
							number={selectedIndex + 1}
							total={items.length}
							previousId={previousId}
							nextId={nextId}
							editable={editable}
							permissions={permissions}
							footer={footer}
							onShow={show}
						/>
					) : null}
				</div>
				{discardDialog}
			</div>
		);
	}

	// ── Phones ───────────────────────────────────────────────────────

	const listRows = items.filter(
		(item) =>
			(filter === "ALL" || (filter === "PENDING") === needsAnswer(item)) &&
			matchesSearch(item, numbers.get(item.id) ?? 0, term),
	);
	const closeList = () => {
		setIsListOpen(false);
		setSearch("");
		setFilter("ALL");
	};
	const jumpTo = (itemId: string) => {
		closeList();
		show(itemId);
	};

	return (
		<>
			{editorItem ? (
				<ParameterScreen
					key={editorItem.id}
					audit={audit}
					item={editorItem}
					number={selectedIndex + 1}
					total={items.length}
					completed={progress.completed}
					previousId={previousId}
					nextId={nextId}
					editable={editable}
					permissions={permissions}
					notices={
						<>
							{isDealerSubmittableStatus(audit.status) ? null : (
								<Alert type="banner" variant="info" title={headline} />
							)}
							{periodNotices}
						</>
					}
					footer={footer}
					onShow={show}
					onOpenList={() => setIsListOpen(true)}
				/>
			) : (
				empty
			)}
			{discardDialog}

			<Modal
				open={isListOpen}
				title={text.allParameters}
				size="md"
				onClose={closeList}
			>
				<div className="space-y-2">
					<SearchInput
						value={search}
						onChange={setSearch}
						placeholder={text.searchPlaceholder}
					/>
					<FilterTabs<ListFilter>
						items={[
							{ value: "ALL", label: text.all, count: items.length },
							{ value: "PENDING", label: text.pending, count: pendingCount },
							{
								value: "DONE",
								label: text.done,
								count: items.length - pendingCount,
							},
						]}
						value={filter}
						onChange={setFilter}
						ariaLabel={text.filterLabel}
						variant="soft"
					/>
					<ul>
						{listRows.map((item) => renderRow(item, () => jumpTo(item.id)))}
					</ul>
					{listRows.length === 0 ? empty : null}
					{primaryAction}
				</div>
			</Modal>
		</>
	);
}
