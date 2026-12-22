// modules/audit/factoryAudit/hooks/useFactoryAuditAssignments.ts
//
// Data + mutations for the auditor's own "My Assignments" worklist:
// the assignment list, one assignment's checklist, saving a checkpoint's
// score, submitting the assignment, and uploading evidence.
//
// Cache strategy is deliberately simple: every mutation here invalidates
// the assignment-checklist query (and, where the assignment's own
// progress/status could have changed, the "my assignments" list too)
// rather than hand-patching the cached, already-mapped
// FactoryAuditAssignmentChecklist in place. A "Save & Next" or a photo
// upload is a deliberate, infrequent user action, not a high-frequency
// keystroke — the extra refetch is a reasonable, simple trade for never
// letting the cache and the server disagree. See
// factory-execution.mappers.ts's header comment for what this module's
// checklist screens deliberately don't do (no cross-navigation draft
// store, no isNotApplicable) — this is the same KISS choice applied to
// data fetching.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "../../../../context/Auth/AuthContext";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
// LivePhotoValue is defined in EvidenceCaptureField.tsx, not re-exported
// from audit-execution.types.ts.
import type { LivePhotoValue } from "../../shared/components/EvidenceCaptureField.tsx";
import { factoryInstanceApi } from "../api/factory-instance.api.ts";
import { factoryAuditKeys } from "../utils/factory-audit.queries.ts";
import {
  mapFactoryAssignmentChecklistResponse,
  mapFactoryAssignmentListItemResponse,
  mapFormToSaveCheckpointPayload,
  mapPhotoToUploadMeta,
} from "../utils/factory-execution.mappers.ts";
import type { ChecklistItemFormValues } from "../types/factory-execution.types.ts";

const ASSIGNMENT_SUBJECT = "assignment";

export function useMyFactoryAssignments() {
  const query = useQuery({
    queryKey: factoryAuditKeys.myAssignments(),
    queryFn: () => factoryInstanceApi.listMyAssignments(),
    staleTime: 30_000,
  });

  return {
    ...query,
    data: query.data?.map(mapFactoryAssignmentListItemResponse),
  };
}

export function useFactoryAssignmentChecklist(
  assignmentId: string | undefined,
) {
  const query = useQuery({
    queryKey: factoryAuditKeys.assignmentChecklist(assignmentId ?? ""),
    queryFn: () =>
      factoryInstanceApi.getAssignmentChecklist(assignmentId ?? ""),
    enabled: Boolean(assignmentId),
    staleTime: 10_000,
  });

  return {
    ...query,
    data: query.data
      ? mapFactoryAssignmentChecklistResponse(query.data)
      : undefined,
  };
}

function useInvalidateAssignment(assignmentId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({
      queryKey: factoryAuditKeys.assignmentChecklist(assignmentId),
    });
    void queryClient.invalidateQueries({
      queryKey: factoryAuditKeys.myAssignments(),
    });
  };
}

/**
 * Saves one checkpoint's score + remark. isNotApplicable is always sent as
 * false — see factory-execution.mappers.ts's header comment for why this
 * pass's UI has no way to mark a checkpoint N/A.
 */
export function useSaveFactoryCheckpointScore(assignmentId: string) {
  const { showToast } = useToast();
  const invalidate = useInvalidateAssignment(assignmentId);

  const mutation = useMutation({
    mutationFn: (variables: {
      checkpointId: string;
      values: ChecklistItemFormValues;
    }) =>
      factoryInstanceApi.saveCheckpointScores(assignmentId, [
        mapFormToSaveCheckpointPayload(
          variables.checkpointId,
          variables.values,
        ),
      ]),
    onSuccess: invalidate,
  });

  const saveScore = async (
    checkpointId: string,
    values: ChecklistItemFormValues,
  ): Promise<boolean> => {
    try {
      await mutation.mutateAsync({ checkpointId, values });
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Not saved",
        description: getAuditActionErrorMessage(error, ASSIGNMENT_SUBJECT),
      });
      return false;
    }
  };

  return { isSaving: mutation.isPending, saveScore };
}

export function useSubmitFactoryAssignment(assignmentId: string) {
  const { showToast } = useToast();
  const invalidate = useInvalidateAssignment(assignmentId);

  const mutation = useMutation({
    mutationFn: () => factoryInstanceApi.submitAssignment(assignmentId),
    onSuccess: invalidate,
  });

  const submit = async (): Promise<boolean> => {
    try {
      await mutation.mutateAsync();
      showToast({
        type: "success",
        title: "Submitted",
        description: "Your scores have been submitted.",
      });
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Not submitted",
        description: getAuditActionErrorMessage(error, ASSIGNMENT_SUBJECT),
      });
      return false;
    }
  };

  return { isSubmitting: mutation.isPending, submit };
}

/**
 * Immediate per-photo upload (this pass's confirmed model — contrast with
 * Dealer's deferred useEvidenceUploader). The caller owns the local
 * optimistic LOCAL -> UPLOADING -> UPLOADED/FAILED transition for its own
 * EvidenceController; this hook only performs the request and refreshes
 * the server-backed checklist once it settles.
 */
export function useUploadFactoryEvidence(assignmentId: string) {
  const invalidate = useInvalidateAssignment(assignmentId);

  const mutation = useMutation({
    mutationFn: (variables: {
      checkpointId: string;
      photo: LivePhotoValue;
    }) => {
      const meta = mapPhotoToUploadMeta(variables.photo);
      if (!meta) {
        return Promise.reject(
          new Error("Location is required. Turn on GPS and retake it."),
        );
      }
      return factoryInstanceApi.uploadEvidence(
        assignmentId,
        variables.checkpointId,
        variables.photo,
        meta,
      );
    },
    onSuccess: invalidate,
  });

  return {
    uploadEvidence: (checkpointId: string, photo: LivePhotoValue) =>
      mutation.mutateAsync({ checkpointId, photo }),
  };
}
