// modules/audit/shared/execution/components/SelfAssessmentForm.tsx
//
// Self-assessment for one parameter: score, remarks, live geotagged photos.
// Presentational: state comes from the module's draft / uploader hooks.

import { useId } from "react";

import Card from "../../../../../components/common/Card";
import TextareaInput from "../../../../../components/forms/TextareaInput";
import ScoreLevelSelector from "../../components/ScoreLevelSelector";
import { EvidenceCaptureField } from "../../components/EvidenceCaptureField";
import { AUDIT_EXECUTION_RULES } from "../audit-execution.config.ts";
import {
	auditExecutionContent as content,
	formatAuditMessage as format,
} from "../audit-execution.content.ts";
import type {
	AuditChecklistItem,
	EvidenceController,
	ItemDraftController,
} from "../audit-execution.types.ts";
import {
	getEvidenceLimits,
	getScoreOptions,
} from "../audit-execution.utils.ts";

const text = content.selfAssessment;

interface SelfAssessmentFormProps {
	item: AuditChecklistItem;
	draft: ItemDraftController;
	uploader: EvidenceController;
	editable: boolean;
	/**
	 * "photoFirst": large photo tiles above the score (wide screens).
	 * "cards": collapsible Photo evidence, Score and Scoring guide (phones).
	 */
	layout?: "default" | "photoFirst" | "cards";
	/** Photos are uploaded on submit instead of on capture. */
	deferredUpload?: boolean;
	/** Score and remarks are fixed (clarification: only photos can be added). */
	answerLocked?: boolean;
}

export default function SelfAssessmentForm({
	item,
	draft,
	uploader,
	editable,
	layout = "default",
	deferredUpload = false,
	answerLocked = false,
}: SelfAssessmentFormProps) {
	const remarksId = useId();
	const { min: minEvidence, max: maxEvidence } = getEvidenceLimits(item);
	const remarksLength = draft.values.remarks.length;

	const uploadedCount = draft.values.evidence.filter(
		(photo) =>
			photo.uploadStatus === "UPLOADED" ||
			(deferredUpload && photo.uploadStatus === "LOCAL"),
	).length;
	const guideLevels = item.isScored
		? item.scoreLevels.filter((level) => level.criteria)
		: [];

	const score = item.isScored ? (
		<ScoreLevelSelector
			label={text.scoreLabel}
			options={getScoreOptions(item)}
			value={draft.values.score}
			onChange={draft.setScore}
			disabled={!editable || answerLocked}
			error={draft.errors.score}
		/>
	) : null;

	const remarks = (
		<div data-no-swipe>
			<TextareaInput
				id={remarksId}
				label={text.remarksLabel}
				placeholder={text.remarksPlaceholder}
				rows={3}
				maxLength={AUDIT_EXECUTION_RULES.text.remarksMaxLength}
				value={draft.values.remarks}
				disabled={!editable || answerLocked}
				error={draft.errors.remarks}
				onChange={(event) => draft.setRemarks(event.target.value)}
			/>
			<p className="mt-1 text-right text-xs tabular-nums text-fg-secondary">
				{remarksLength}/{AUDIT_EXECUTION_RULES.text.remarksMaxLength}
			</p>
		</div>
	);

	const photos =
		maxEvidence > 0 || item.referencePhotoUrl ? (
			<EvidenceCaptureField
				layout={
					layout === "photoFirst"
						? "tiles"
						: layout === "cards"
							? "strip"
							: "default"
				}
				value={draft.values.evidence}
				minFiles={minEvidence}
				maxFiles={maxEvidence}
				required={item.evidenceRequired}
				disabled={!editable}
				readOnly={!editable}
				deferred={deferredUpload}
				error={draft.errors.evidence}
				onCapture={uploader.addCapturedPhoto}
				onRetry={uploader.retryUpload}
				onRemove={uploader.removePhoto}
				referencePhotoUrl={item.referencePhotoUrl}
			/>
		) : null;

	if (layout === "cards") {
		return (
			<>
				{photos ? (
					<Card
						variant="outlined"
						accordion
						titleAs="h3"
						className="audit-accordion"
						title={
							<span className="audit-accordion-title">
								<span>{text.photoEvidence}</span>
								<span className="text-xs font-normal tabular-nums text-fg-secondary">
									{format(text.photoCount, {
										count: uploadedCount,
										max: maxEvidence,
									})}
								</span>
							</span>
						}
					>
						{photos}
					</Card>
				) : null}

				{score ? (
					<Card
						variant="outlined"
						accordion
						titleAs="h3"
						className="audit-accordion"
						title={`${text.scoreLabel} *`}
					>
						{score}
					</Card>
				) : null}

				{guideLevels.length > 0 ? (
					<Card
						variant="outlined"
						accordion
						titleAs="h3"
						className="audit-accordion"
						title={text.scoringGuide}
					>
						<dl className="space-y-2">
							{guideLevels.map((level) => (
								<div
									key={level.score}
									className="flex gap-3 rounded-md border border-line p-2 text-sm"
								>
									<dt className="w-6 shrink-0 text-center font-semibold tabular-nums text-fg">
										{level.score}
									</dt>
									<dd className="min-w-0 break-words text-fg-secondary">
										{level.criteria}
									</dd>
								</div>
							))}
						</dl>
					</Card>
				) : null}

				<Card variant="outlined" padding="default">
					{remarks}
				</Card>
			</>
		);
	}

	return (
		<div className="flex flex-col gap-5">
			{score ? (
				<fieldset className="space-y-2">
					<legend className="text-sm font-medium text-fg-label">
						{text.scoreLabel}
						<span className="ml-1 text-xs font-normal text-fg-secondary">
							{format(text.scoreRange, {
								min: item.minScore,
								max: item.maxScore,
							})}
						</span>
					</legend>
					{score}
				</fieldset>
			) : null}

			{remarks}

			{photos ? (
				<div
					data-no-swipe
					className={layout === "photoFirst" ? "order-first" : undefined}
				>
					{photos}
				</div>
			) : null}
		</div>
	);
}
