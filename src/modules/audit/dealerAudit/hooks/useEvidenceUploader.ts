// modules/audit/dealerAudit/hooks/useEvidenceUploader.ts
//
// Evidence for one parameter. Captured photos stay on the device (in the
// draft) and removals are only noted; useSendDealerAnswers uploads and
// deletes them when the dealer submits.

import { useCallback } from "react";

import { revokeFilePreview } from "../../../../components/ui/FileUpload/fileUpload.helpers";
import type { LivePhotoValue } from "../../shared/components/EvidenceCaptureField.tsx";
import { dealerCycleContent } from "../content/dealer-cycle.content.ts";

interface UseEvidenceUploaderOptions {
	evidence: readonly LivePhotoValue[];
	updateEvidence: (
		updater: (previous: LivePhotoValue[]) => LivePhotoValue[],
	) => void;
	maxCount: number;
	/** During a clarification, photos the reviewer has seen stay. */
	keepStored: boolean;
}

export interface EvidenceUploader {
	addCapturedPhoto: (photo: LivePhotoValue) => void;
	retryUpload: (photoId: string) => void;
	removePhoto: (photoId: string) => void;
}

export function useEvidenceUploader({
	evidence,
	updateEvidence,
	maxCount,
	keepStored,
}: UseEvidenceUploaderOptions): EvidenceUploader {
	const addCapturedPhoto = useCallback(
		(photo: LivePhotoValue) => {
			if (evidence.length >= maxCount) return;
			updateEvidence((previous) => [
				...previous,
				{ ...photo, uploadStatus: "LOCAL" },
			]);
		},
		[evidence.length, maxCount, updateEvidence],
	);

	// Nothing uploads from the item screen, so there is nothing to retry.
	const retryUpload = useCallback(() => undefined, []);

	const removePhoto = useCallback(
		(photoId: string) => {
			const photo = evidence.find((entry) => entry.id === photoId);
			if (!photo) return;
			if (keepStored && photo.uploadStatus === "UPLOADED") {
				window.alert(dealerCycleContent.stepper.photoLocked);
				return;
			}
			updateEvidence((previous) =>
				previous.filter((entry) => entry.id !== photoId),
			);
			if (photo.isLocal) revokeFilePreview(photo);
		},
		[evidence, keepStored, updateEvidence],
	);

	return { addCapturedPhoto, retryUpload, removePhoto };
}
