// modules/audit/dealerAudit/hooks/useReviewItemDraft.ts
//
// The reviewer's unsent assessment. Nothing is sent while scoring: decisions
// are held here (memory only) and sent together by useSendReviewDrafts from
// the review summary.

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

import { mapItemToReviewFormValues } from "../utils/dealer-audit.mappers.ts";
import {
	collectReviewItemIssues,
	type ReviewFieldName,
} from "../../shared/execution/audit-execution.validation.ts";
import type {
	DealerAuditChecklistItem,
	DealerAuditSection,
	ReviewItemFormValues,
} from "../types/dealer-audit.types.ts";
import { createDraftStore, draftKey } from "./useChecklistItemDraft";

export const reviewDrafts = createDraftStore<ReviewItemFormValues>();

export const isSameReviewValues = (
	a: ReviewItemFormValues,
	b: ReviewItemFormValues,
): boolean =>
	a.score === b.score &&
	a.remarks === b.remarks &&
	a.decision === b.decision &&
	a.scoreChangeReason === b.scoreChangeReason;

/** Server checklist + unsent reviews. An unfinished one stays "pending". */
function applyReviewDraft(
	auditId: string,
	item: DealerAuditChecklistItem,
): DealerAuditChecklistItem {
	const draft = reviewDrafts.get(draftKey(auditId, item.id));
	if (!draft) return item;
	const isComplete =
		collectReviewItemIssues(item, item.self.score, draft, "complete").length ===
		0;
	return {
		...item,
		review: {
			score: draft.score,
			remarks: draft.remarks,
			decision: isComplete ? draft.decision : "PENDING",
			scoreChangeReason: draft.scoreChangeReason || null,
			reviewedAt: item.review?.reviewedAt ?? null,
		},
	};
}

export function useReviewDraftSections(
	auditId: string,
	sections: readonly DealerAuditSection[],
): DealerAuditSection[] {
	const version = useSyncExternalStore(
		reviewDrafts.subscribe,
		reviewDrafts.getVersion,
	);
	return useMemo(
		() =>
			sections.map((section) => ({
				...section,
				items: section.items.map((item) => applyReviewDraft(auditId, item)),
			})),
		// The version says when the store changed.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[auditId, sections, version],
	);
}

export type ReviewFieldErrors = Partial<Record<ReviewFieldName, string>>;

export interface ReviewItemDraft {
	values: ReviewItemFormValues;
	setScore: (score: number) => void;
	setRemarks: (remarks: string) => void;
	setDecision: (decision: ReviewItemFormValues["decision"]) => void;
	setScoreChangeReason: (reason: string) => void;
	errors: ReviewFieldErrors;
	isDirty: boolean;
	/** false = the reviewer's changes are incomplete; shows what is missing. */
	validate: () => boolean;
}

export function useReviewItemDraft({
	auditId,
	item,
}: {
	auditId: string;
	/** The server copy, without drafts laid over it. */
	item: DealerAuditChecklistItem;
}): ReviewItemDraft {
	const key = draftKey(auditId, item.id);
	const baseline = useMemo(() => mapItemToReviewFormValues(item), [item]);
	const stored = useSyncExternalStore(reviewDrafts.subscribe, () =>
		reviewDrafts.get(key),
	);
	const values = stored ?? baseline;
	const [showMissing, setShowMissing] = useState(false);

	const update = useCallback(
		(patch: Partial<ReviewItemFormValues>) => {
			const next = { ...(reviewDrafts.get(key) ?? baseline), ...patch };
			if (isSameReviewValues(next, baseline)) reviewDrafts.delete(key);
			else reviewDrafts.set(key, next);
		},
		[baseline, key],
	);

	const errors = useMemo<ReviewFieldErrors>(() => {
		const result: ReviewFieldErrors = {};
		for (const issue of collectReviewItemIssues(
			item,
			item.self.score,
			values,
			showMissing ? "complete" : "draft",
		)) {
			if (!result[issue.field]) result[issue.field] = issue.message;
		}
		return result;
	}, [item, showMissing, values]);

	const validate = (): boolean => {
		const current = reviewDrafts.get(key);
		if (!current) return true;
		const isValid =
			collectReviewItemIssues(item, item.self.score, current, "complete")
				.length === 0;
		setShowMissing(!isValid);
		return isValid;
	};

	return {
		values,
		setScore: (score) => update({ score }),
		setRemarks: (remarks) => update({ remarks }),
		setDecision: (decision) =>
			// Accepting the dealer's answer keeps their score unless changed.
			update(
				decision === "ACCEPTED" &&
					values.score === null &&
					item.self.score !== null
					? { decision, score: item.self.score }
					: { decision },
			),
		setScoreChangeReason: (scoreChangeReason) => update({ scoreChangeReason }),
		errors,
		isDirty: stored !== undefined,
		validate,
	};
}
