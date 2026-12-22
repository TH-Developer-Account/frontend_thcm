// modules/audit/factoryAudit/hooks/useFactoryChecklistItemDraft.ts
//
// Local edit state for one checkpoint on the auditor's item screen, plus
// the two actions that leave that state: saving the score/remark and
// capturing/uploading a photo.
//
// Deliberately plain useState, not Dealer's useSyncExternalStore-backed
// cross-navigation draft store (dealerAnswerDrafts): this pass's UX is
// "type, then press Save & Next" per checkpoint (see
// useFactoryAuditAssignments.ts's header comment) — there is no unsent
// typing to preserve across a navigation the way Dealer's autosave-at-
// submit model needs. Resetting local state when the checkpoint id
// changes is enough; see the effect below.
//
// Evidence is uploaded immediately (addCapturedPhoto calls the upload API
// directly), per the immediate-upload decision — contrast with Dealer's
// useEvidenceUploader, which only stages LOCAL photos. Because there is
// no evidence-delete endpoint for Factory Audit in this pass,
// removePhoto only ever removes a FAILED (never-uploaded) entry — an
// UPLOADED photo has no way to be removed here. This is a real, accepted
// scope gap, not an oversight.

import { useCallback, useEffect, useState } from "react";

import { revokeFilePreview } from "../../../../components/ui/FileUpload/fileUpload.helpers";
import type {
  AuditChecklistItem,
  ChecklistItemFormValues,
  EvidenceController,
  ItemDraftController,
} from "../../shared/execution/audit-execution.types.ts";
// LivePhotoValue is defined in EvidenceCaptureField.tsx, not re-exported
// from audit-execution.types.ts.
import type { LivePhotoValue } from "../../shared/components/EvidenceCaptureField.tsx";
import {
  mapFactoryItemToFormValues,
  mapFactoryEvidenceResponse,
} from "../utils/factory-execution.mappers.ts";
import {
  useSaveFactoryCheckpointScore,
  useUploadFactoryEvidence,
} from "./useFactoryAuditAssignments.ts";

interface UseFactoryChecklistItemDraftOptions {
  assignmentId: string;
  item: AuditChecklistItem;
}

export function useFactoryChecklistItemDraft({
  assignmentId,
  item,
}: UseFactoryChecklistItemDraftOptions): {
  draft: ItemDraftController;
  uploader: EvidenceController;
  save: () => Promise<boolean>;
  isSaving: boolean;
} {
  const [values, setValues] = useState<ChecklistItemFormValues>(() =>
    mapFactoryItemToFormValues(item),
  );

  // Reset local edits when the checkpoint itself changes (new screen) —
  // not on every re-render of the same item, which would wipe in-progress
  // typing every time a background refetch resolves.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    setValues(mapFactoryItemToFormValues(item));
  }, [item.id]);

  const { isSaving, saveScore } = useSaveFactoryCheckpointScore(assignmentId);
  const { uploadEvidence } = useUploadFactoryEvidence(assignmentId);

  const setScore = useCallback(
    (score: number) => setValues((current) => ({ ...current, score })),
    [],
  );
  const setRemarks = useCallback(
    (remarks: string) => setValues((current) => ({ ...current, remarks })),
    [],
  );

  const addCapturedPhoto = useCallback(
    (photo: LivePhotoValue) => {
      if (values.evidence.length >= item.maxEvidenceCount) return;
      setValues((current) => ({
        ...current,
        evidence: [
          ...current.evidence,
          { ...photo, uploadStatus: "UPLOADING" },
        ],
      }));
      uploadEvidence(item.id, photo)
        .then((response) => {
          const uploaded = mapFactoryEvidenceResponse(response);
          setValues((current) => ({
            ...current,
            evidence: current.evidence.map((entry) =>
              entry.id === photo.id
                ? { ...photo, id: uploaded.id, uploadStatus: "UPLOADED" }
                : entry,
            ),
          }));
        })
        .catch((error: unknown) => {
          setValues((current) => ({
            ...current,
            evidence: current.evidence.map((entry) =>
              entry.id === photo.id
                ? {
                    ...entry,
                    uploadStatus: "FAILED",
                    uploadError:
                      error instanceof Error ? error.message : "Upload failed",
                  }
                : entry,
            ),
          }));
        });
    },
    [item.id, item.maxEvidenceCount, uploadEvidence, values.evidence.length],
  );

  const retryUpload = useCallback(
    (photoId: string) => {
      const photo = values.evidence.find((entry) => entry.id === photoId);
      if (!photo) return;
      setValues((current) => ({
        ...current,
        evidence: current.evidence.map((entry) =>
          entry.id === photoId
            ? { ...entry, uploadStatus: "UPLOADING", uploadError: undefined }
            : entry,
        ),
      }));
      uploadEvidence(item.id, photo)
        .then((response) => {
          const uploaded = mapFactoryEvidenceResponse(response);
          setValues((current) => ({
            ...current,
            evidence: current.evidence.map((entry) =>
              entry.id === photoId
                ? { ...photo, id: uploaded.id, uploadStatus: "UPLOADED" }
                : entry,
            ),
          }));
        })
        .catch((error: unknown) => {
          setValues((current) => ({
            ...current,
            evidence: current.evidence.map((entry) =>
              entry.id === photoId
                ? {
                    ...entry,
                    uploadStatus: "FAILED",
                    uploadError:
                      error instanceof Error ? error.message : "Upload failed",
                  }
                : entry,
            ),
          }));
        });
    },
    [item.id, uploadEvidence, values.evidence],
  );

  // Only a FAILED (never-uploaded) photo can be removed here — see this
  // file's header comment for why an UPLOADED one cannot.
  const removePhoto = useCallback((photoId: string) => {
    setValues((current) => {
      const photo = current.evidence.find((entry) => entry.id === photoId);
      if (!photo || photo.uploadStatus !== "FAILED") return current;
      if (photo.isLocal) revokeFilePreview(photo);
      return {
        ...current,
        evidence: current.evidence.filter((entry) => entry.id !== photoId),
      };
    });
  }, []);

  const save = useCallback(
    () => saveScore(item.id, values),
    [item.id, saveScore, values],
  );

  return {
    draft: { values, setScore, setRemarks, errors: {} },
    uploader: { addCapturedPhoto, retryUpload, removePhoto },
    save,
    isSaving,
  };
}
