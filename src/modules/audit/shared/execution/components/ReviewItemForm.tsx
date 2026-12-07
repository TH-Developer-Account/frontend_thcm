// modules/audit/shared/execution/components/ReviewItemForm.tsx
//
// Reviewer's assessment for one parameter. The self-assessed score stays separate
// (shown above, never overwritten). N/A is not offered: score the parameter 0.
//
// Score rule: the reviewer may lower the self-assessed score by at most
// AUDIT_EXECUTION_RULES.review.maxScoreDrop marks. Lower options are locked, and
// tapping one opens a highlighted prompt to send the parameter for clarification
// instead.

import {
	AlertTriangle,
	Check,
	CheckCircle2,
	MessageSquareWarning,
	Send,
} from "lucide-react";
import { useId, useState } from "react";

import TextareaInput from "../../../../../components/forms/TextareaInput";
import ScoreLevelSelector from "../../components/ScoreLevelSelector";
import { AUDIT_EXECUTION_RULES } from "../audit-execution.config.ts";
import {
	auditExecutionContent as content,
	formatAuditMessage as format,
} from "../audit-execution.content.ts";
import type {
	AuditChecklistItem,
	ReviewDraftController,
	ReviewItemFormValues,
} from "../audit-execution.types.ts";
import {
	getReviewerMinScore,
	getScoreOptions,
	hasScoreChanged,
} from "../audit-execution.utils.ts";

const text = content.review;

type SelectableDecision = Exclude<
	ReviewItemFormValues["decision"],
	"PENDING" | "NOT_APPLICABLE"
>;

const DECISIONS: readonly SelectableDecision[] = [
	"ACCEPTED",
	"CLARIFICATION_REQUIRED",
];

/** Icon and selected colours per decision; text and icon carry the meaning too. */
const DECISION_STYLES = {
	ACCEPTED: {
		Icon: Check,
		selected: "border-positive-line bg-positive-bg text-positive-text",
	},
	CLARIFICATION_REQUIRED: {
		Icon: MessageSquareWarning,
		selected: "border-caution-line bg-caution-bg text-caution-text",
	},
} as const;

interface ReviewItemFormProps {
	item: AuditChecklistItem;
	draft: ReviewDraftController;
	editable: boolean;
	/** Render only one half, so a screen can put them in separate cards. */
	part?: "score" | "decision";
}

export default function ReviewItemForm({
	item,
	draft,
	editable,
	part,
}: ReviewItemFormProps) {
	const decisionErrorId = useId();
	const [dropAttempted, setDropAttempted] = useState(false);

	const options = getScoreOptions(item);
	const minScore = getReviewerMinScore(item.self.score);
	const blockedScores =
		minScore === null
			? []
			: options
					.map((option) => option.score)
					.filter((score) => score < minScore);
	const scoreChanged = hasScoreChanged(item.self.score, draft.values.score);
	const isSentForClarification =
		draft.values.decision === "CLARIFICATION_REQUIRED";
	const maxDrop = AUDIT_EXECUTION_RULES.review.maxScoreDrop;

	const handleSendForClarification = () => {
		draft.setDecision("CLARIFICATION_REQUIRED");
		setDropAttempted(false);
	};

	return (
		<div className="space-y-5">
			{item.isScored && part !== "decision" ? (
				<fieldset className="space-y-2">
					<legend className="text-sm font-medium text-fg-label">
						{text.scoreLabel}
					</legend>
					{blockedScores.length > 0 ? (
						<p className="text-xs text-fg-secondary">
							{format(text.scoreDropRule, {
								self: item.self.score ?? 0,
								min: minScore ?? 0,
								max: maxDrop,
							})}
						</p>
					) : null}
					<ScoreLevelSelector
						label={text.scoreLabel}
						options={options}
						value={draft.values.score}
						onChange={(score) => {
							setDropAttempted(false);
							draft.setScore(score);
						}}
						disabled={!editable}
						error={draft.errors.score}
						blockedScores={blockedScores}
						blockedHint={text.scoreDropBlockedHint}
						onBlockedSelect={() => setDropAttempted(true)}
					/>

					{/* Highlighted prompt: lowering by 2+ marks goes back as a clarification. */}
					{editable &&
					(dropAttempted || isSentForClarification) &&
					blockedScores.length > 0 ? (
						<div
							role={isSentForClarification ? "status" : "alert"}
							className={`rounded-lg border-2 p-3 text-sm ${
								isSentForClarification
									? "border-positive-line bg-positive-bg text-positive-text"
									: "border-caution-line bg-caution-bg text-caution-text"
							}`}
						>
							<p className="flex items-start gap-2 font-semibold">
								{isSentForClarification ? (
									<CheckCircle2
										className="mt-0.5 size-4 shrink-0"
										aria-hidden="true"
									/>
								) : (
									<AlertTriangle
										className="mt-0.5 size-4 shrink-0"
										aria-hidden="true"
									/>
								)}
								{isSentForClarification
									? text.scoreDropSentTitle
									: format(text.scoreDropTitle, { max: maxDrop })}
							</p>
							<p className="mt-1 text-fg">
								{isSentForClarification
									? text.scoreDropSentBody
									: format(text.scoreDropBody, { max: maxDrop })}
							</p>
							{!isSentForClarification ? (
								<button
									type="button"
									onClick={handleSendForClarification}
									className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-md bg-caution-text px-4 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
								>
									<Send className="size-4" aria-hidden="true" />
									{text.scoreDropAction}
								</button>
							) : null}
						</div>
					) : null}
				</fieldset>
			) : null}

			{scoreChanged && part !== "score" ? (
				<div data-no-swipe>
					<TextareaInput
						label={text.scoreChangeReasonLabel}
						placeholder={text.scoreChangeReasonPlaceholder}
						rows={2}
						maxLength={AUDIT_EXECUTION_RULES.text.reasonMaxLength}
						value={draft.values.scoreChangeReason}
						disabled={!editable}
						error={draft.errors.scoreChangeReason}
						onChange={(event) => draft.setScoreChangeReason(event.target.value)}
					/>
				</div>
			) : null}

			{part !== "score" ? (
				<>
					<fieldset className="space-y-2" data-no-swipe>
						<legend className="text-sm font-medium text-fg-label">
							{text.decisionLabel}
						</legend>
						<div
							role="radiogroup"
							aria-label={text.decisionLabel}
							aria-invalid={draft.errors.decision ? true : undefined}
							aria-describedby={
								draft.errors.decision ? decisionErrorId : undefined
							}
							className="grid gap-2 sm:grid-cols-2"
						>
							{DECISIONS.map((decision) => {
								const selected = draft.values.decision === decision;
								const { Icon, selected: selectedClass } =
									DECISION_STYLES[decision];
								return (
									<button
										key={decision}
										type="button"
										role="radio"
										aria-checked={selected}
										disabled={!editable}
										onClick={() => draft.setDecision(decision)}
										className={`inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 px-3 py-2 text-sm font-semibold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 ${
											selected
												? selectedClass
												: "border-line-strong bg-surface text-fg-label hover:border-accent hover:text-accent-text"
										}`}
									>
										<Icon className="size-4 shrink-0" aria-hidden="true" />
										{text.decisions[decision]}
									</button>
								);
							})}
						</div>
						{isSentForClarification && blockedScores.length === 0 ? (
							<p className="text-xs text-fg-secondary" role="status">
								{text.clarificationHint}
							</p>
						) : null}
						{draft.errors.decision ? (
							<p id={decisionErrorId} className="form-error-text" role="alert">
								{draft.errors.decision}
							</p>
						) : null}
					</fieldset>

					<div data-no-swipe>
						<TextareaInput
							label={text.remarksLabel}
							placeholder={text.remarksPlaceholder}
							rows={3}
							maxLength={AUDIT_EXECUTION_RULES.text.remarksMaxLength}
							value={draft.values.remarks}
							disabled={!editable}
							error={draft.errors.remarks}
							onChange={(event) => draft.setRemarks(event.target.value)}
						/>
					</div>
				</>
			) : null}
		</div>
	);
}
