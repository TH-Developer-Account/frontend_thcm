// modules/audit/dealerAudit/hooks/useChecklistItemDraft.ts
//
// The dealer's unsent answers. Nothing is sent while answering: score,
// remarks, photos and clarification replies are held here and sent together
// by useSendDealerAnswers when the dealer presses Submit.
//
//  • Memory only — nothing audit-related is written to browser storage, so a
//    refresh loses unsent work (the browser warns first).
//  • The server copy (query cache) and the draft are kept apart; a refetch
//    never overwrites what the user typed.
//  • useDealerDraftSections lays the drafts over the server checklist, so
//    progress, totals and validation include unsent work.

import { useCallback, useMemo, useSyncExternalStore } from "react";

import { mapItemToFormValues } from "../utils/dealer-audit.mappers.ts";
import {
	collectSelfItemIssues,
	toSelfSnapshot,
	type ItemFieldName,
} from "../../shared/execution/audit-execution.validation.ts";
import type {
	ChecklistItemFormValues,
	DealerAuditChecklistItem,
	DealerAuditSection,
} from "../types/dealer-audit.types.ts";
import type { LivePhotoValue } from "../../shared/components/EvidenceCaptureField.tsx";

// ── Observable in-memory store (also used by the reviewer drafts) ─────

export function createDraftStore<T>() {
	const drafts = new Map<string, T>();
	const listeners = new Set<() => void>();
	let version = 0;
	const warn = (event: BeforeUnloadEvent) => {
		event.preventDefault();
		event.returnValue = "";
	};
	const emit = () => {
		version += 1;
		if (drafts.size > 0) window.addEventListener("beforeunload", warn);
		else window.removeEventListener("beforeunload", warn);
		listeners.forEach((listener) => listener());
	};

	return {
		get: (key: string): T | undefined => drafts.get(key),
		set: (key: string, value: T) => {
			drafts.set(key, value);
			emit();
		},
		delete: (key: string) => {
			if (drafts.delete(key)) emit();
		},
		clear: (auditId: string) => {
			for (const key of [...drafts.keys()]) {
				if (key.startsWith(`${auditId}:`)) drafts.delete(key);
			}
			emit();
		},
		has: (auditId: string): boolean =>
			[...drafts.keys()].some((key) => key.startsWith(`${auditId}:`)),
		subscribe: (listener: () => void) => {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		getVersion: () => version,
	};
}

export const draftKey = (auditId: string, itemId: string) =>
	`${auditId}:${itemId}`;

export const dealerAnswerDrafts = createDraftStore<ChecklistItemFormValues>();
export const dealerResponseDrafts = createDraftStore<string>();

export const hasDealerDrafts = (auditId: string): boolean =>
	dealerAnswerDrafts.has(auditId) || dealerResponseDrafts.has(auditId);

export const clearAuditDrafts = (auditId: string): void => {
	dealerAnswerDrafts.clear(auditId);
	dealerResponseDrafts.clear(auditId);
};

const evidenceSignature = (evidence: readonly LivePhotoValue[]): string =>
	evidence.map((photo) => photo.id).join("|");

export const isSameFormValues = (
	a: ChecklistItemFormValues,
	b: ChecklistItemFormValues,
): boolean =>
	a.score === b.score &&
	a.remarks === b.remarks &&
	evidenceSignature(a.evidence) === evidenceSignature(b.evidence);

// ── Server checklist + unsent answers ─────────────────────────────────

function applyDealerDraft(
	auditId: string,
	item: DealerAuditChecklistItem,
): DealerAuditChecklistItem {
	const key = draftKey(auditId, item.id);
	const draft = dealerAnswerDrafts.get(key);
	const response = dealerResponseDrafts.get(key);
	let next = item;

	if (draft) {
		const answered = item.isScored
			? draft.score !== null
			: draft.remarks.trim() !== "";
		next = {
			...next,
			self: {
				...item.self,
				score: draft.score,
				remarks: draft.remarks,
				evidence: draft.evidence.map((photo) => ({
					id: photo.id,
					url: photo.url,
					thumbnailUrl: null,
					fileName: photo.name,
					sizeBytes: photo.size,
					mimeType: photo.type,
					capturedAt: photo.location?.capturedAt ?? "",
					latitude: photo.location?.latitude ?? 0,
					longitude: photo.location?.longitude ?? 0,
					accuracyMeters: photo.location?.accuracy ?? null,
				})),
				isComplete:
					answered &&
					collectSelfItemIssues(item, toSelfSnapshot(draft), "complete", true)
						.length === 0,
			},
		};
	}
	if (response !== undefined && next.clarification) {
		next = { ...next, clarification: { ...next.clarification, response } };
	}
	return next;
}

export function useDealerDraftSections(
	auditId: string,
	sections: readonly DealerAuditSection[],
): DealerAuditSection[] {
	const answers = useSyncExternalStore(
		dealerAnswerDrafts.subscribe,
		dealerAnswerDrafts.getVersion,
	);
	const responses = useSyncExternalStore(
		dealerResponseDrafts.subscribe,
		dealerResponseDrafts.getVersion,
	);
	return useMemo(
		() =>
			sections.map((section) => ({
				...section,
				items: section.items.map((item) => applyDealerDraft(auditId, item)),
			})),
		// The versions say when the stores changed.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[auditId, sections, answers, responses],
	);
}

/** The unsent reply to a clarification on one parameter. */
export function useClarificationDraft(auditId: string, itemId: string) {
	const key = draftKey(auditId, itemId);
	const value = useSyncExternalStore(dealerResponseDrafts.subscribe, () =>
		dealerResponseDrafts.get(key),
	);
	return {
		value: value ?? "",
		onChange: (next: string) =>
			next.trim()
				? dealerResponseDrafts.set(key, next)
				: dealerResponseDrafts.delete(key),
	};
}

// ── One parameter ─────────────────────────────────────────────────────

export type ItemFieldErrors = Partial<Record<ItemFieldName, string>>;

export interface ChecklistItemDraft {
	values: ChecklistItemFormValues;
	setScore: (score: number) => void;
	setRemarks: (remarks: string) => void;
	updateEvidence: (
		updater: (previous: LivePhotoValue[]) => LivePhotoValue[],
	) => void;
	/** Only wrong values; what is missing is listed on the summary page. */
	errors: ItemFieldErrors;
	/** Changed on this device and not sent yet. */
	isDirty: boolean;
}

export function useChecklistItemDraft({
	auditId,
	item,
}: {
	auditId: string;
	/** The server copy, without drafts laid over it. */
	item: DealerAuditChecklistItem;
}): ChecklistItemDraft {
	const key = draftKey(auditId, item.id);
	const baseline = useMemo(() => mapItemToFormValues(item), [item]);
	const stored = useSyncExternalStore(dealerAnswerDrafts.subscribe, () =>
		dealerAnswerDrafts.get(key),
	);
	const values = stored ?? baseline;

	const update = useCallback(
		(change: (current: ChecklistItemFormValues) => ChecklistItemFormValues) => {
			const next = change(dealerAnswerDrafts.get(key) ?? baseline);
			if (isSameFormValues(next, baseline)) dealerAnswerDrafts.delete(key);
			else dealerAnswerDrafts.set(key, next);
		},
		[baseline, key],
	);

	const errors = useMemo<ItemFieldErrors>(() => {
		const result: ItemFieldErrors = {};
		for (const issue of collectSelfItemIssues(
			item,
			toSelfSnapshot(values),
			"draft",
			true,
		)) {
			if (!result[issue.field]) result[issue.field] = issue.message;
		}
		return result;
	}, [item, values]);

	return {
		values,
		setScore: (score) => update((current) => ({ ...current, score })),
		setRemarks: (remarks) => update((current) => ({ ...current, remarks })),
		updateEvidence: useCallback(
			(updater) =>
				update((current) => ({
					...current,
					evidence: updater(current.evidence),
				})),
			[update],
		),
		errors,
		isDirty: stored !== undefined,
	};
}
