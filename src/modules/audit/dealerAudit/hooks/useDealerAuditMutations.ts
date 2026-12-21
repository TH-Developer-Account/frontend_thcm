// modules/audit/dealerAudit/hooks/useDealerAuditMutations.ts
//
// Write-side orchestration: mutations + targeted cache updates + toasts.
// Errors are NOT toasted here — dialogs and forms render `mutation.error`
// inline so the user keeps their entered text and can retry.

import {
	useMutation,
	useQueryClient,
	type QueryClient,
} from "@tanstack/react-query";
import { useState } from "react";

import { useToast } from "../../../../context/Auth/AuthContext";
import { dealerAuditApi } from "../api/dealer-audit.api.ts";
import { dealerAuditContent as content } from "../content/dealer-audit.content.ts";
import {
	adminDashboardAuditsKey,
	dealerAuditKeys,
} from "../utils/dealer-audit.queries.ts";
import { isClarificationStatus } from "../utils/dealer-audit.status.ts";
import { mapItemToFormValues } from "../utils/dealer-audit.mappers.ts";
import { mapEvidenceToPhoto } from "../../shared/execution/audit-execution.mappers.ts";
import { flattenChecklistItems } from "../../shared/execution/audit-execution.utils.ts";
import {
	collectReviewItemIssues,
	collectSelfItemIssues,
	toSelfSnapshot,
} from "../../shared/execution/audit-execution.validation.ts";
import {
	dealerAnswerDrafts,
	dealerResponseDrafts,
	draftKey,
} from "./useChecklistItemDraft";
import { reviewDrafts } from "./useReviewItemDraft";
import type {
	AuditVersionVariables,
	DealerAudit,
	DealerAuditChecklist,
	DealerAuditChecklistItem,
	ReAuditVariables,
	ChangeDueDateVariables,
	ReassignReviewerVariables,
	RaiseClarificationVariables,
	RejectAuditVariables,
	ApproveAuditVariables,
	BulkDecisionItem,
	BulkDecisionSummary,
	SaveAuditItemResult,
} from "../types/dealer-audit.types.ts";

// ── Cache helpers ─────────────────────────────────────────────────────

const mapChecklistItems = (
	checklist: DealerAuditChecklist,
	itemId: string,
	update: (item: DealerAuditChecklistItem) => DealerAuditChecklistItem,
): DealerAuditChecklist => ({
	...checklist,
	sections: checklist.sections.map((section) => ({
		...section,
		items: section.items.map((item) =>
			item.id === itemId ? update(item) : item,
		),
	})),
});

/** Writes one saved item + the new audit status/version into the cache. */
function patchChecklistFromSave(
	queryClient: QueryClient,
	auditId: string,
	result: SaveAuditItemResult,
): void {
	queryClient.setQueryData<DealerAuditChecklist>(
		dealerAuditKeys.checklist(auditId),
		(current) =>
			current
				? {
						...mapChecklistItems(current, result.item.id, () => result.item),
						status: result.auditStatus,
						version: result.auditVersion,
					}
				: current,
	);
	queryClient.setQueryData<DealerAudit>(
		dealerAuditKeys.detail(auditId),
		(current) =>
			current
				? {
						...current,
						status: result.auditStatus,
						version: result.auditVersion,
						completedItems: result.completedItems,
						totalItems: result.totalItems,
					}
				: current,
	);
}

/** After a workflow transition: replace the detail, refresh the rest. */
function applyAuditTransition(
	queryClient: QueryClient,
	audit: DealerAudit,
): void {
	queryClient.setQueryData<DealerAudit>(
		dealerAuditKeys.detail(audit.id),
		audit,
	);
	// Only the affected families — never the whole app cache.
	void queryClient.invalidateQueries({
		queryKey: dealerAuditKeys.checklist(audit.id),
	});
	void queryClient.invalidateQueries({
		queryKey: dealerAuditKeys.history(audit.id),
	});
	void queryClient.invalidateQueries({
		queryKey: dealerAuditKeys.report(audit.id),
	});
	void queryClient.invalidateQueries({ queryKey: dealerAuditKeys.lists() });
	// The admin dashboard's calendar and lists are built from this same list.
	void queryClient.invalidateQueries({ queryKey: adminDashboardAuditsKey });
}

type ToastCopy = { title: string; description: string };

function useSuccessToast() {
	const { showToast } = useToast();
	return (copy: ToastCopy) =>
		showToast({
			type: "success",
			title: copy.title,
			description: copy.description,
		});
}

// ── Sending what was held on screen ───────────────────────────────────
// Nothing is sent while answering or scoring. These run the existing
// per-parameter calls one after another when the user submits. Each draft is
// dropped as soon as the server has it, so "Submit" again after a failure
// carries on from where it stopped.

export type SendProgress = {
	done: number;
	total: number;
};

const checklistItemsFromCache = (queryClient: QueryClient, auditId: string) =>
	flattenChecklistItems(
		queryClient.getQueryData<DealerAuditChecklist>(
			dealerAuditKeys.checklist(auditId),
		)?.sections ?? [],
	) as DealerAuditChecklistItem[];

const patchItem = (
	queryClient: QueryClient,
	auditId: string,
	itemId: string,
	update: (item: DealerAuditChecklistItem) => DealerAuditChecklistItem,
): void => {
	queryClient.setQueryData<DealerAuditChecklist>(
		dealerAuditKeys.checklist(auditId),
		(current) =>
			current ? mapChecklistItems(current, itemId, update) : current,
	);
};

const refreshAudit = (queryClient: QueryClient, auditId: string): void => {
	void queryClient.invalidateQueries({
		queryKey: dealerAuditKeys.detail(auditId),
	});
	void queryClient.invalidateQueries({
		queryKey: dealerAuditKeys.checklist(auditId),
	});
	void queryClient.invalidateQueries({ queryKey: dealerAuditKeys.lists() });
};

/** Removed photos first (frees room under the limit), then the new ones. */
async function sendEvidence(
	queryClient: QueryClient,
	auditId: string,
	item: DealerAuditChecklistItem,
): Promise<void> {
	const key = draftKey(auditId, item.id);
	const draft = dealerAnswerDrafts.get(key);
	if (!draft) return;
	const kept = new Set(draft.evidence.map((photo) => photo.id));

	for (const stored of item.self.evidence) {
		if (kept.has(stored.id)) continue;
		await dealerAuditApi.deleteEvidence({
			auditId,
			itemId: item.id,
			evidenceId: stored.id,
		});
		patchItem(queryClient, auditId, item.id, (current) => ({
			...current,
			self: {
				...current.self,
				evidence: current.self.evidence.filter(
					(entry) => entry.id !== stored.id,
				),
			},
		}));
	}

	for (const photo of draft.evidence) {
		if (photo.uploadStatus === "UPLOADED") continue;
		const saved = await dealerAuditApi.uploadEvidence({
			auditId,
			itemId: item.id,
			photo,
		});
		patchItem(queryClient, auditId, item.id, (current) => ({
			...current,
			self: { ...current.self, evidence: [...current.self.evidence, saved] },
		}));
		const latest = dealerAnswerDrafts.get(key) ?? draft;
		dealerAnswerDrafts.set(key, {
			...latest,
			evidence: latest.evidence.map((entry) =>
				entry.id === photo.id ? mapEvidenceToPhoto(saved) : entry,
			),
		});
	}
}

/** Dealer: photos + answers, then submit (or the clarification replies). */
export function useSendDealerAnswers() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();
	const [progress, setProgress] = useState<SendProgress | null>(null);

	const mutation = useMutation({
		mutationFn: async (audit: DealerAudit) => {
			const auditId = audit.id;
			const clarifying = isClarificationStatus(audit.status);
			const pending = checklistItemsFromCache(queryClient, auditId).filter(
				(item) => {
					const key = draftKey(auditId, item.id);
					return clarifying
						? item.clarification?.status === "OPEN" &&
								dealerResponseDrafts.get(key) !== undefined
						: dealerAnswerDrafts.get(key) !== undefined;
				},
			);

			for (const [index, item] of pending.entries()) {
				setProgress({ done: index + 1, total: pending.length });
				const key = draftKey(auditId, item.id);
				await sendEvidence(queryClient, auditId, item);

				if (clarifying) {
					const response = dealerResponseDrafts.get(key) ?? "";
					const updated = await dealerAuditApi.respondToClarification({
						auditId,
						itemId: item.id,
						response,
					});
					patchItem(queryClient, auditId, item.id, () => updated);
					dealerResponseDrafts.delete(key);
				} else {
					const values =
						dealerAnswerDrafts.get(key) ?? mapItemToFormValues(item);
					const result = await dealerAuditApi.saveAuditItem({
						auditId,
						itemId: item.id,
						values,
						markComplete:
							collectSelfItemIssues(item, toSelfSnapshot(values), "complete")
								.length === 0,
					});
					patchChecklistFromSave(queryClient, auditId, result);
				}
				dealerAnswerDrafts.delete(key);
			}

			// The last clarification reply resubmits the audit on the server.
			if (clarifying) return dealerAuditApi.getAudit(auditId);
			return dealerAuditApi.submitAudit({ auditId, version: audit.version });
		},
		onSuccess: (audit) => {
			applyAuditTransition(queryClient, audit);
			toastSuccess(
				audit.status === "CLARIFICATION_REQUIRED"
					? content.toasts.clarificationResponded
					: content.toasts.auditSubmitted,
			);
		},
		onError: (_error, audit) => refreshAudit(queryClient, audit.id),
		onSettled: () => setProgress(null),
	});

	return { ...mutation, progress };
}

/** Reviewer: sends every held decision. Resolves with how many were sent. */
export function useSendReviewDrafts() {
	const queryClient = useQueryClient();
	const [progress, setProgress] = useState<SendProgress | null>(null);

	const mutation = useMutation({
		mutationFn: async (auditId: string): Promise<number> => {
			const pending = checklistItemsFromCache(queryClient, auditId).flatMap(
				(item) => {
					const values = reviewDrafts.get(draftKey(auditId, item.id));
					const isReady =
						values &&
						collectReviewItemIssues(item, item.self.score, values, "complete")
							.length === 0;
					return isReady ? [{ item, values }] : [];
				},
			);

			for (const [index, { item, values }] of pending.entries()) {
				setProgress({ done: index + 1, total: pending.length });
				const result = await dealerAuditApi.reviewAuditItem({
					auditId,
					itemId: item.id,
					values,
					selfScore: item.self.score,
				});
				patchChecklistFromSave(queryClient, auditId, result);
				reviewDrafts.delete(draftKey(auditId, item.id));
			}
			return pending.length;
		},
		onError: (_error, auditId) => refreshAudit(queryClient, auditId),
		onSettled: () => setProgress(null),
	});

	return { ...mutation, progress };
}

export function useSubmitAudit() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (variables: AuditVersionVariables) =>
			dealerAuditApi.submitAudit(variables),
		onSuccess: (audit) => {
			applyAuditTransition(queryClient, audit);
			toastSuccess(content.toasts.auditSubmitted);
		},
	});
}

// ── Reviewer ──────────────────────────────────────────────────────────

export function useStartReview() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (auditId: string) => dealerAuditApi.startReview(auditId),
		onSuccess: (audit) => {
			applyAuditTransition(queryClient, audit);
			toastSuccess(content.toasts.reviewStarted);
		},
	});
}

export function useRaiseClarification() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (variables: RaiseClarificationVariables) =>
			dealerAuditApi.raiseClarification(variables),
		onSuccess: (audit) => {
			applyAuditTransition(queryClient, audit);
			toastSuccess(content.toasts.clarificationRaised);
		},
	});
}

export function useSubmitReview() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (variables: AuditVersionVariables) =>
			dealerAuditApi.submitReview(variables),
		onSuccess: (audit) => {
			applyAuditTransition(queryClient, audit);
			toastSuccess(content.toasts.reviewSubmitted);
		},
	});
}

export function useGenerateReport() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (auditId: string) => dealerAuditApi.generateReport(auditId),
		onSuccess: (audit) => {
			applyAuditTransition(queryClient, audit);
			toastSuccess({
				title: "Report generated",
				description: "Check it, then send the audit for approval.",
			});
		},
	});
}

export function useSendForApproval() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (auditId: string) => dealerAuditApi.sendForApproval(auditId),
		onSuccess: (audit) => {
			applyAuditTransition(queryClient, audit);
			toastSuccess({
				title: "Sent for approval",
				description: "The approver has been notified.",
			});
		},
	});
}

// ── Approver ──────────────────────────────────────────────────────────

export function useApproveAudit() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (variables: ApproveAuditVariables) =>
			dealerAuditApi.approveAudit(variables),
		onSuccess: (audit) => {
			applyAuditTransition(queryClient, audit);
			toastSuccess(content.toasts.approved);
		},
	});
}

export function useRejectAudit() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (variables: RejectAuditVariables) =>
			dealerAuditApi.rejectAudit(variables),
		onSuccess: (audit) => {
			applyAuditTransition(queryClient, audit);
			toastSuccess(content.toasts.rejected);
		},
	});
}

// Most audits one bulk request carries. Matches the backend limit.
const BULK_DECISION_CHUNK = 100;

/**
 * Approves or rejects many audits. Sent in chunks, and the results are merged
 * into one summary. Every dealer-audit list is refreshed, because decided
 * audits leave the approver queue.
 */
export function useDecideAuditsInBulk() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (variables: {
			action: "approve" | "reject";
			items: BulkDecisionItem[];
		}): Promise<BulkDecisionSummary> => {
			const summary: BulkDecisionSummary = {
				succeeded: 0,
				failed: 0,
				results: [],
			};
			for (let i = 0; i < variables.items.length; i += BULK_DECISION_CHUNK) {
				const part = await dealerAuditApi.decideAuditsInBulk(
					variables.action,
					variables.items.slice(i, i + BULK_DECISION_CHUNK),
				);
				summary.succeeded += part.succeeded;
				summary.failed += part.failed;
				summary.results.push(...part.results);
			}
			return summary;
		},
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: dealerAuditKeys.all });
		},
	});
}

// ── Admin / manager ───────────────────────────────────────────────────

export function useReassignReviewer() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (variables: ReassignReviewerVariables) =>
			dealerAuditApi.reassignReviewer(variables),
		onSuccess: (audit) => {
			applyAuditTransition(queryClient, audit);
			toastSuccess(content.toasts.reassigned);
		},
	});
}

export function useChangeDueDate() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (variables: ChangeDueDateVariables) =>
			dealerAuditApi.changeDueDate(variables),
		onSuccess: (audit, variables) => {
			queryClient.setQueryData<DealerAudit>(
				dealerAuditKeys.detail(audit.id),
				audit,
			);
			void queryClient.invalidateQueries({
				queryKey: dealerAuditKeys.history(variables.auditId),
			});
			void queryClient.invalidateQueries({ queryKey: dealerAuditKeys.lists() });
			toastSuccess({
				title: "Due date changed",
				description: "The dealer has been told the new due date.",
			});
		},
	});
}

export function useReAudit() {
	const queryClient = useQueryClient();
	const toastSuccess = useSuccessToast();

	return useMutation({
		mutationFn: (variables: ReAuditVariables) =>
			dealerAuditApi.reAudit(variables),
		onSuccess: (audit, variables) => {
			queryClient.setQueryData<DealerAudit>(
				dealerAuditKeys.detail(audit.id),
				audit,
			);
			void queryClient.invalidateQueries({
				queryKey: dealerAuditKeys.history(variables.auditId),
			});
			void queryClient.invalidateQueries({ queryKey: dealerAuditKeys.lists() });
			toastSuccess(content.toasts.reAuditCreated);
		},
	});
}
