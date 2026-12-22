// modules/audit/factoryAudit/hooks/useFactoryAuditReview.ts
//
// Data + mutations for the Reviewer surface on one audit instance:
// progress, cross-auditor comparison, finalize, flag/unflag, and submit
// for approval. Mirrors useFactoryAuditAssignments.ts's own conventions
// (useQuery + mapper for reads, useMutation + invalidate + toast for
// writes) rather than inventing a second data-fetching style for the
// same module.
//
// Cache strategy, same reasoning as useFactoryAuditAssignments.ts's header
// comment: every mutation here invalidates the instance-detail and
// comparison queries rather than hand-patching the cache — finalize,
// flag/unflag and submit-for-approval are all deliberate, infrequent
// Reviewer actions, not high-frequency input, so the extra refetch is a
// reasonable, simple trade.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "../../../../context/Auth/AuthContext";
import {
  useApproveWorkflowStageMutation,
  useActivateFirstStageMutation,
  useClarifyWorkflowStageMutation,
  useRejectWorkflowStageMutation,
} from "../../../workflows";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { factoryInstanceApi } from "../api/factory-instance.api.ts";
import { factoryAuditKeys } from "../utils/factory-audit.queries.ts";
import { mapInstanceDetailResponse } from "../utils/factory-review.mappers.ts";

const INSTANCE_SUBJECT = "audit instance";

export function useFactoryAuditInstanceDetail(instanceId: string | undefined) {
  const query = useQuery({
    queryKey: factoryAuditKeys.instanceDetail(instanceId ?? ""),
    queryFn: () => factoryInstanceApi.getInstance(instanceId ?? ""),
    enabled: Boolean(instanceId),
    staleTime: 10_000,
  });

  return {
    ...query,
    data: query.data ? mapInstanceDetailResponse(query.data) : undefined,
  };
}

export function useFactoryAuditRoundProgress(instanceId: string | undefined) {
  return useQuery({
    queryKey: factoryAuditKeys.roundProgress(instanceId ?? ""),
    queryFn: () => factoryInstanceApi.getRoundProgress(instanceId ?? ""),
    enabled: Boolean(instanceId),
    staleTime: 10_000,
  });
}

/**
 * Raw comparison rows (checkpointId + per-auditor scores only) — left
 * unmapped here because the join to a checkpoint's label/section needs
 * the template's checklist tree, which the caller already holds via
 * useFactoryChecklistTemplate (useFactoryChecklistTemplateEditor.ts).
 * The caller passes both into mapComparisonRows (factory-review.mappers.ts)
 * once it has them, rather than this hook re-fetching the template itself
 * and duplicating that existing hook's cache entry.
 */
export function useFactoryAuditRoundComparison(instanceId: string | undefined) {
  return useQuery({
    queryKey: factoryAuditKeys.roundComparison(instanceId ?? ""),
    queryFn: () => factoryInstanceApi.getRoundComparison(instanceId ?? ""),
    enabled: Boolean(instanceId),
    staleTime: 10_000,
  });
}

function useInvalidateInstance(instanceId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({
      queryKey: factoryAuditKeys.instanceDetail(instanceId),
    });
    void queryClient.invalidateQueries({
      queryKey: factoryAuditKeys.roundComparison(instanceId),
    });
  };
}

export function useFinalizeFactoryAuditRound(instanceId: string) {
  const { showToast } = useToast();
  const invalidate = useInvalidateInstance(instanceId);

  const mutation = useMutation({
    mutationFn: () => factoryInstanceApi.finalizeRound(instanceId),
    onSuccess: invalidate,
  });

  const finalize = async (): Promise<boolean> => {
    try {
      await mutation.mutateAsync();
      showToast({
        type: "success",
        title: "Scoring finalized",
        description: "Each checkpoint's final score has been computed.",
      });
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Not finalized",
        description: getAuditActionErrorMessage(error, INSTANCE_SUBJECT),
      });
      return false;
    }
  };

  return { isFinalizing: mutation.isPending, finalize };
}

export function useFlagFactoryAuditCheckpoint(instanceId: string) {
  const { showToast } = useToast();
  const invalidate = useInvalidateInstance(instanceId);

  const mutation = useMutation({
    mutationFn: (variables: { checkpointId: string; remark: string }) =>
      factoryInstanceApi.flagCheckpoint(instanceId, variables.checkpointId, {
        remark: variables.remark,
      }),
    onSuccess: invalidate,
  });

  const flag = async (
    checkpointId: string,
    remark: string,
  ): Promise<boolean> => {
    try {
      await mutation.mutateAsync({ checkpointId, remark });
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Not flagged",
        description: getAuditActionErrorMessage(error, INSTANCE_SUBJECT),
      });
      return false;
    }
  };

  return { isFlagging: mutation.isPending, flag };
}

export function useUnflagFactoryAuditCheckpoint(instanceId: string) {
  const { showToast } = useToast();
  const invalidate = useInvalidateInstance(instanceId);

  const mutation = useMutation({
    mutationFn: (checkpointId: string) =>
      factoryInstanceApi.unflagCheckpoint(instanceId, checkpointId),
    onSuccess: invalidate,
  });

  const unflag = async (checkpointId: string): Promise<boolean> => {
    try {
      await mutation.mutateAsync(checkpointId);
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Not unflagged",
        description: getAuditActionErrorMessage(error, INSTANCE_SUBJECT),
      });
      return false;
    }
  };

  return { isUnflagging: mutation.isPending, unflag };
}

export function useSubmitFactoryAuditForApproval(instanceId: string) {
  const { showToast } = useToast();
  const invalidate = useInvalidateInstance(instanceId);

  const mutation = useMutation({
    mutationFn: () => factoryInstanceApi.submitForApproval(instanceId),
    onSuccess: invalidate,
  });

  const submitForApproval = async (): Promise<boolean> => {
    try {
      await mutation.mutateAsync();
      showToast({
        type: "success",
        title: "Submitted for approval",
        description: "This audit has been sent into the approval workflow.",
      });
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Not submitted",
        description: getAuditActionErrorMessage(error, INSTANCE_SUBJECT),
      });
      return false;
    }
  };

  return { isSubmitting: mutation.isPending, submitForApproval };
}

// ── Workflow approver surface: Approve / Reject / Clarify / Resubmit ──
//
// Thin wrappers around the generic kernel workflow mutations (modules/
// workflows) — Factory Audit adds nothing subject-specific here (no
// post-approval re-scoring, no stage edits on resubmit), only the
// toast + cache-invalidation conventions this file already uses for
// finalize/flag/unflag/submit-for-approval above.
//
// Each takes the stageId of the CURRENT stage (resolved by the caller via
// getWorkflowApproverData(activeWorkflow, currentUser).currentStage?.id —
// see FactoryAuditInstanceDetailPage.tsx), not the instance id — the
// generic workflow endpoints are keyed by stage, not by subject.

/**
 * GET /pdf/FACTORY_AUDIT/:instanceId/url — the generated report PDF.
 * Only resolves once an instance has been submitted for approval (see
 * factoryInstanceApi.getReportUrl's own doc comment); callers pass
 * `enabled: Boolean(instance?.activeWorkflow)` so this never fires early.
 */
export function useFactoryAuditReport(
  instanceId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["factory-audit", "report", instanceId ?? ""],
    queryFn: () => factoryInstanceApi.getReportUrl(instanceId ?? ""),
    enabled: Boolean(instanceId) && enabled,
    staleTime: 60_000,
  });
}

export function useApproveFactoryAuditInstance(instanceId: string) {
  const { showToast } = useToast();
  const invalidate = useInvalidateInstance(instanceId);
  const { mutateAsync, loading } = useApproveWorkflowStageMutation();

  const approve = async (stageId: string, reason: string): Promise<boolean> => {
    try {
      await mutateAsync(stageId, reason);
      showToast({
        type: "success",
        title: "Approved",
        description: "Your approval has been recorded.",
      });
      invalidate();
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Not approved",
        description: getAuditActionErrorMessage(error, INSTANCE_SUBJECT),
      });
      return false;
    }
  };

  return { isApproving: loading, approve };
}

export function useRejectFactoryAuditInstance(instanceId: string) {
  const { showToast } = useToast();
  const invalidate = useInvalidateInstance(instanceId);
  const { mutateAsync, loading } = useRejectWorkflowStageMutation();

  const reject = async (stageId: string, reason: string): Promise<boolean> => {
    try {
      await mutateAsync(stageId, reason);
      showToast({
        type: "success",
        title: "Rejected",
        description: "This audit has been rejected.",
      });
      invalidate();
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Not rejected",
        description: getAuditActionErrorMessage(error, INSTANCE_SUBJECT),
      });
      return false;
    }
  };

  return { isRejecting: loading, reject };
}

export function useClarifyFactoryAuditInstance(instanceId: string) {
  const { showToast } = useToast();
  const invalidate = useInvalidateInstance(instanceId);
  const { mutateAsync, loading } = useClarifyWorkflowStageMutation();

  const clarify = async (stageId: string, reason: string): Promise<boolean> => {
    try {
      await mutateAsync(stageId, reason);
      showToast({
        type: "success",
        title: "Sent back for clarification",
        description:
          "The initiator can review the report, add a comment, and resubmit.",
      });
      invalidate();
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Not sent back",
        description: getAuditActionErrorMessage(error, INSTANCE_SUBJECT),
      });
      return false;
    }
  };

  return { isClarifying: loading, clarify };
}

/**
 * Resubmits after a clarify — the plain (no stageEdits/newTemplateId) path,
 * which just flips the existing draft stage 1 PENDING → IN_PROGRESS. There
 * is no re-scoring surface for Factory Audit's clarify flow: the initiator
 * only reviews the PDF and adds a comment before calling this.
 */
export function useResubmitFactoryAuditInstance(instanceId: string) {
  const { showToast } = useToast();
  const invalidate = useInvalidateInstance(instanceId);
  const { mutateAsync, loading } = useActivateFirstStageMutation();

  const resubmit = async (workflowId: string): Promise<boolean> => {
    try {
      await mutateAsync({ workflowId });
      showToast({
        type: "success",
        title: "Resubmitted",
        description: "This audit has been resubmitted for approval.",
      });
      invalidate();
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Not resubmitted",
        description: getAuditActionErrorMessage(error, INSTANCE_SUBJECT),
      });
      return false;
    }
  };

  return { isResubmitting: loading, resubmit };
}
