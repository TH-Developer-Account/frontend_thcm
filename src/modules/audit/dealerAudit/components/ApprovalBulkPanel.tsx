// modules/audit/dealerAudit/components/ApprovalBulkPanel.tsx
//
// Approver queue, grouped by reviewer and zone. Tick audits, then approve or
// reject them together. Every audit needs its own remark: one shared remark can
// be copied to all of them, but each row stays editable.

import { useMemo, useState } from "react";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { SearchInput } from "../../../../components/forms/SearchInput";
import SelectInput from "../../../../components/forms/SelectInput";
import TextareaInput from "../../../../components/forms/TextareaInput";
import { AUDIT_EXECUTION_RULES } from "../../shared/execution/audit-execution.config.ts";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import {
	dealerCycleContent as content,
	formatCycleMessage,
} from "../content/dealer-cycle.content.ts";
import { useDecideAuditsInBulk } from "../hooks/useDealerAuditMutations";
import type {
	BulkDecisionSummary,
	DealerAuditListItem,
} from "../types/dealer-audit.types.ts";
import { formatPeriodLabel } from "../utils/dealer-audit.sla.ts";
import "../styles/approval-bulk.css";

const text = content.queue.approver.bulk;
const MIN_REJECT_REMARK = AUDIT_EXECUTION_RULES.text.reasonMinLength;

type Decision = "approve" | "reject";

/** Value of the "All zones" / "All reviewers" choice in the filter menus. */
const ALL = "";

interface ApprovalGroup {
	key: string;
	reviewerName: string;
	zone: string;
	items: DealerAuditListItem[];
}

/** Groups the queue by reviewer, then zone. Sorted by reviewer name, then zone. */
export function groupApprovalQueue(
	audits: readonly DealerAuditListItem[],
	labels: { noReviewer: string; noZone: string },
): ApprovalGroup[] {
	const groups = new Map<string, ApprovalGroup>();
	for (const audit of audits) {
		const reviewerName = audit.assignedReviewer?.name ?? labels.noReviewer;
		const zone = audit.zone ?? labels.noZone;
		const key = `${reviewerName}|${zone}`;
		let group = groups.get(key);
		if (!group) {
			group = { key, reviewerName, zone, items: [] };
			groups.set(key, group);
		}
		group.items.push(audit);
	}
	return [...groups.values()].sort(
		(a, b) =>
			a.reviewerName.localeCompare(b.reviewerName) ||
			a.zone.localeCompare(b.zone, undefined, { numeric: true }),
	);
}

const formatDue = (value: string | null) =>
	value
		? new Date(value).toLocaleDateString("en-IN", {
				day: "2-digit",
				month: "short",
				year: "numeric",
			})
		: "–";

const formatScore = (audit: DealerAuditListItem) => {
	const score = audit.reviewerScore ?? audit.selfScore;
	return score === null || score === undefined
		? "–"
		: `${score} / ${audit.maxScore}`;
};

interface ApprovalBulkPanelProps {
	audits: readonly DealerAuditListItem[];
	emptyTitle: string;
	onOpen: (auditId: string) => void;
}

export default function ApprovalBulkPanel({
	audits,
	emptyTitle,
	onOpen,
}: ApprovalBulkPanelProps) {
	const bulkDecide = useDecideAuditsInBulk();

	const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
	const [remarks, setRemarks] = useState<Record<string, string>>({});
	const [decision, setDecision] = useState<Decision | null>(null);
	const [sharedDraft, setSharedDraft] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [summary, setSummary] = useState<BulkDecisionSummary | null>(null);

	const [query, setQuery] = useState("");
	const [zoneFilter, setZoneFilter] = useState(ALL);
	const [reviewerFilter, setReviewerFilter] = useState(ALL);

	const zoneOf = (audit: DealerAuditListItem) => audit.zone ?? text.noZone;
	const reviewerOf = (audit: DealerAuditListItem) =>
		audit.assignedReviewer?.name ?? text.noReviewer;

	const zoneOptions = useMemo(
		() => [
			{ value: ALL, label: text.allZones },
			...[...new Set(audits.map(zoneOf))]
				.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
				.map((zone) => ({ value: zone, label: zone })),
		],
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[audits],
	);
	const reviewerOptions = useMemo(
		() => [
			{ value: ALL, label: text.allReviewers },
			...[...new Set(audits.map(reviewerOf))]
				.sort((a, b) => a.localeCompare(b))
				.map((name) => ({ value: name, label: name })),
		],
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[audits],
	);

	// What the filters show. Selection only ever acts on audits you can see.
	const visibleAudits = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return audits.filter((audit) => {
			if (zoneFilter !== ALL && zoneOf(audit) !== zoneFilter) return false;
			if (reviewerFilter !== ALL && reviewerOf(audit) !== reviewerFilter)
				return false;
			if (!needle) return true;
			return [
				audit.dealerName,
				audit.dealerCode,
				audit.location,
				audit.auditNumber,
				audit.assignedReviewer?.name,
			]
				.filter(Boolean)
				.some((value) => String(value).toLowerCase().includes(needle));
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [audits, query, zoneFilter, reviewerFilter]);

	const groups = useMemo(
		() =>
			groupApprovalQueue(visibleAudits, {
				noReviewer: text.noReviewer,
				noZone: text.noZone,
			}),
		[visibleAudits],
	);
	const selectedItems = useMemo(
		() => visibleAudits.filter((audit) => selectedIds.has(audit.id)),
		[visibleAudits, selectedIds],
	);
	const allVisibleSelected =
		visibleAudits.length > 0 && selectedItems.length === visibleAudits.length;
	const toggleAllVisible = () =>
		setSelectedIds((current) => {
			const next = new Set(current);
			for (const audit of visibleAudits) {
				if (allVisibleSelected) next.delete(audit.id);
				else next.add(audit.id);
			}
			return next;
		});
	const inRemarksStep = decision !== null;

	const toggle = (auditId: string) =>
		setSelectedIds((current) => {
			const next = new Set(current);
			if (next.has(auditId)) next.delete(auditId);
			else next.add(auditId);
			return next;
		});

	const toggleGroup = (group: ApprovalGroup) =>
		setSelectedIds((current) => {
			const next = new Set(current);
			const allSelected = group.items.every((item) => next.has(item.id));
			for (const item of group.items) {
				if (allSelected) next.delete(item.id);
				else next.add(item.id);
			}
			return next;
		});

	const startDecision = (value: Decision) => {
		setDecision(value);
		setError(null);
		setSummary(null);
	};

	const backToSelection = () => {
		setDecision(null);
		setError(null);
	};

	const applyShared = () =>
		setRemarks((current) => {
			const next = { ...current };
			for (const item of selectedItems) next[item.id] = sharedDraft;
			return next;
		});

	const confirm = async () => {
		if (!decision) return;
		const min = decision === "reject" ? MIN_REJECT_REMARK : 1;
		const missing = selectedItems.some(
			(item) => (remarks[item.id] ?? "").trim().length < min,
		);
		if (missing) {
			setError(text.remarkRequired);
			return;
		}
		setError(null);
		try {
			const result = await bulkDecide.mutateAsync({
				action: decision,
				items: selectedItems.map((item) => ({
					auditId: item.id,
					remarks: remarks[item.id] ?? "",
				})),
			});
			// Decided audits leave the selection, so only failures stay ticked.
			const done = new Set(
				result.results.filter((r) => r.ok).map((r) => r.auditId),
			);
			setSelectedIds((current) => {
				const next = new Set(current);
				for (const id of done) next.delete(id);
				return next;
			});
			setRemarks((current) => {
				const next = { ...current };
				for (const id of done) delete next[id];
				return next;
			});
			setSummary(result);
			setDecision(null);
		} catch (cause) {
			setError(getAuditActionErrorMessage(cause, "audit"));
		}
	};

	const confirmLabel =
		decision === "reject"
			? formatCycleMessage(text.confirmReject, { count: selectedItems.length })
			: formatCycleMessage(text.confirmApprove, {
					count: selectedItems.length,
				});

	return (
		<div className="approval-bulk">
			{summary ? (
				<div className="approval-bulk-summary" role="status">
					<p>
						{formatCycleMessage(text.result, {
							succeeded: summary.succeeded,
							failed: summary.failed,
						})}
					</p>
					{summary.failed > 0 ? (
						<Alert
							variant="error"
							title={text.failedHeading}
							description={summary.results
								.filter((r) => !r.ok)
								.map((r) => {
									const audit = audits.find((a) => a.id === r.auditId);
									return `${audit?.dealerName ?? r.auditId}: ${r.error ?? ""}`;
								})
								.join(" · ")}
						/>
					) : null}
				</div>
			) : null}

			{!inRemarksStep ? (
				<>
					<p className="approval-bulk-help">{text.help}</p>

					{audits.length === 0 ? (
						<p className="approval-bulk-empty">{emptyTitle}</p>
					) : (
						<div className="approval-bulk-filters">
							<SearchInput
								value={query}
								onChange={setQuery}
								placeholder={text.searchPlaceholder}
								containerClassName="approval-bulk-search"
							/>
							<SelectInput
								name="approval-zone"
								aria-label={text.zoneLabel}
								options={zoneOptions}
								value={
									zoneOptions.find((option) => option.value === zoneFilter) ??
									zoneOptions[0]
								}
								onChange={(option) => setZoneFilter(option?.value ?? ALL)}
							/>
							<SelectInput
								name="approval-reviewer"
								aria-label={text.reviewerLabel}
								options={reviewerOptions}
								value={
									reviewerOptions.find(
										(option) => option.value === reviewerFilter,
									) ?? reviewerOptions[0]
								}
								onChange={(option) => setReviewerFilter(option?.value ?? ALL)}
							/>
							<Button
								type="button"
								text={allVisibleSelected ? text.clearSelection : text.selectAll}
								appearance="standard"
								variant="outline"
								disabled={visibleAudits.length === 0}
								onClick={toggleAllVisible}
							/>
						</div>
					)}

					{audits.length > 0 && visibleAudits.length === 0 ? (
						<p className="approval-bulk-empty" role="status">
							{text.noMatch}
						</p>
					) : null}

					{groups.map((group) => {
						const selectedInGroup = group.items.filter((item) =>
							selectedIds.has(item.id),
						).length;
						return (
							<section
								key={group.key}
								className="approval-bulk-group"
								aria-label={`${group.reviewerName}, ${group.zone}`}
							>
								<header className="approval-bulk-group-head">
									<div>
										<strong>{group.reviewerName}</strong>
										<span> · {group.zone}</span>
									</div>
									<span>
										{group.items.length} ·{" "}
										{formatCycleMessage(text.selected, {
											count: selectedInGroup,
										})}
									</span>
									<Button
										type="button"
										text={text.selectGroup}
										appearance="standard"
										variant="outline"
										onClick={() => toggleGroup(group)}
									/>
								</header>
								<ul className="approval-bulk-rows">
									{group.items.map((item) => (
										<li key={item.id} className="approval-bulk-row">
											<label className="approval-bulk-pick">
												<input
													type="checkbox"
													checked={selectedIds.has(item.id)}
													onChange={() => toggle(item.id)}
													aria-label={item.dealerName}
												/>
												<span>
													{item.dealerName}
													{item.location ? ` · ${item.location}` : ""}
												</span>
											</label>
											<span className="approval-bulk-meta">
												{formatPeriodLabel(item.period)}
											</span>
											<span className="approval-bulk-meta">
												Due {formatDue(item.dueAt)}
											</span>
											<span className="approval-bulk-score">
												{formatScore(item)}
											</span>
											<Button
												type="button"
												text={text.open}
												appearance="standard"
												variant="outline"
												className="approval-bulk-open"
												onClick={() => onOpen(item.id)}
											/>
										</li>
									))}
								</ul>
							</section>
						);
					})}

					{selectedItems.length > 0 ? (
						<div className="approval-bulk-bar" role="toolbar">
							<span className="approval-bulk-count">
								{formatCycleMessage(text.selected, {
									count: selectedItems.length,
								})}
							</span>
							<Button
								type="button"
								text={text.clearSelection}
								appearance="standard"
								variant="outline"
								onClick={() => setSelectedIds(new Set())}
							/>
							<Button
								type="button"
								text={text.rejectSelected}
								appearance="standard"
								variant="danger"
								onClick={() => startDecision("reject")}
							/>
							<Button
								type="button"
								text={text.approveSelected}
								appearance="standard"
								variant="brand"
								onClick={() => startDecision("approve")}
							/>
						</div>
					) : null}
				</>
			) : (
				<Card
					variant="outlined"
					padding="default"
					title={
						decision === "reject" ? text.rejectSelected : text.approveSelected
					}
				>
					<div className="approval-bulk-remarks">
						<TextareaInput
							name="approval-shared-remark"
							label={text.sharedRemark}
							value={sharedDraft}
							onChange={(event) => setSharedDraft(event.target.value)}
						/>
						<Button
							type="button"
							text={text.applyShared}
							appearance="standard"
							variant="outline"
							onClick={applyShared}
						/>

						{selectedItems.map((item) => (
							<TextareaInput
								key={item.id}
								name={`approval-remark-${item.id}`}
								label={formatCycleMessage(text.remarkFor, {
									dealer: item.dealerName,
								})}
								value={remarks[item.id] ?? ""}
								onChange={(event) => {
									const value = event.target.value;
									setRemarks((current) => ({ ...current, [item.id]: value }));
								}}
							/>
						))}
					</div>

					{error ? <Alert variant="error" title={error} /> : null}

					<div className="approval-bulk-actions">
						<Button
							type="button"
							text={text.cancel}
							appearance="standard"
							variant="outline"
							onClick={backToSelection}
							disabled={bulkDecide.isPending}
						/>
						<Button
							type="button"
							text={bulkDecide.isPending ? text.working : confirmLabel}
							appearance="standard"
							variant={decision === "reject" ? "danger" : "brand"}
							loading={bulkDecide.isPending}
							disabled={bulkDecide.isPending}
							onClick={() => void confirm()}
						/>
					</div>
				</Card>
			)}
		</div>
	);
}
