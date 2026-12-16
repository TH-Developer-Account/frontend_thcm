import { useState } from "react";
import {
	ArrowLeft,
	BadgeCheck,
	CircleX,
	MessageSquareWarning,
} from "lucide-react";

import { Alert } from "../../../components/common/Alert";
import Button from "../../../components/common/Button";
import TextareaInput from "../../../components/forms/TextareaInput";
import {
	currencyFormatter,
	useReimbursementClaimFormContext,
} from "../hooks/useReimbursementClaimForm";
import type { ClaimDecisionAction } from "../types/medicalClaimListing.types";
import { MAX_REASON_LENGTH } from "../utils/reimbursementClaim.schemas";

const MIN_REASON_LENGTH = 3;

type ClaimDecisionPanelProps = {
	/** Side-column card (no Back button). */
	card?: boolean;
};

/**
 * Approver / TCS decision on the whole claim (Dec 2026 change set):
 *
 *   - Each bill line is approved or rejected in the table; nothing is sent
 *     per line.
 *   - Here the reviewer picks the claim-level action — Approve (Approver:
 *     "Recommend for payment", TCS: "Approve for payment"), Reject, or Send
 *     for Clarification — and every line decision goes with it in ONE request.
 *   - Partly rejected claims are allowed: approved lines move on, rejected
 *     lines stay highlighted and the retiree raises them in a fresh claim.
 */
export const ClaimDecisionPanel = ({ card = false }: ClaimDecisionPanelProps) => {
	const {
		canApprove,
		canClarify,
		canCompleteStage,
		decisionSummary,
		decisionLoading,
		handleDecision,
		isFinalStage,
		onBack,
		savedClaims,
	} = useReimbursementClaimFormContext();

	const [reason, setReason] = useState("");
	const [reasonError, setReasonError] = useState<string | undefined>();
	const [pending, setPending] = useState<ClaimDecisionAction | null>(null);

	const approveLabel = isFinalStage ? "Approve for payment" : "Recommend for payment";
	const trimmed = reason.trim();

	const ask = (action: ClaimDecisionAction) => {
		if (trimmed.length < MIN_REASON_LENGTH) {
			setReasonError(
				action === "CLARIFY"
					? "Tell the retiree what to correct (at least 3 characters)."
					: "Add a reason (at least 3 characters).",
			);
			return;
		}
		setReasonError(undefined);
		setPending(action);
	};

	const confirm = async () => {
		if (!pending) return;
		try {
			await handleDecision(pending, trimmed);
			setReason("");
			setPending(null);
		} catch {
			// The page / form already toasted why; keep the reason so it can be retried.
			setPending(null);
		}
	};

	const { approved, rejected, pending: undecided, locked, approvedTotal } =
		decisionSummary;
	const allRejected = approved === 0 && undecided === 0 && rejected + locked > 0;

	const confirmText: Record<ClaimDecisionAction, string> = {
		APPROVE: `${approveLabel}: ${approved} line${approved === 1 ? "" : "s"} approved (${currencyFormatter.format(approvedTotal)})${
			rejected
				? `, ${rejected} rejected. Rejected lines stay highlighted; the retiree raises them in a fresh claim.`
				: "."
		}${isFinalStage ? " The retiree is emailed the approved claim PDF with the bills." : " The claim then goes to TCS."}`,
		REJECT: `Reject the whole claim? All ${savedClaims.length - locked} open line${
			savedClaims.length - locked === 1 ? "" : "s"
		} will be rejected and the retiree will be emailed.`,
		CLARIFY:
			"Send the claim back to the retiree to correct and resubmit? Your remarks on the lines are shared with them, and every line is reviewed again after the resubmission.",
	};

	return (
		<section
			className={card ? "approval-decision-card" : "flex w-full flex-col gap-3"}
			aria-label="Your decision"
		>
			{card ? (
				<div className="approval-decision-card-head">
					<span className="approval-decision-card-eyebrow">Your decision</span>
				</div>
			) : null}

			<div className="flex flex-col gap-3">
				<dl className="grid grid-cols-3 gap-2 text-center text-xs">
					<div className="rounded-md bg-emerald-50 px-2 py-1.5">
						<dt className="text-emerald-800">Approved</dt>
						<dd className="text-base font-semibold text-emerald-900">{approved}</dd>
					</div>
					<div className="rounded-md bg-red-50 px-2 py-1.5">
						<dt className="text-red-800">Rejected</dt>
						<dd className="text-base font-semibold text-red-900">
							{rejected + locked}
						</dd>
					</div>
					<div className="rounded-md bg-slate-100 px-2 py-1.5">
						<dt className="text-slate-700">To decide</dt>
						<dd className="text-base font-semibold text-slate-900">{undecided}</dd>
					</div>
				</dl>
				<p className="text-xs text-iron">
					Approved total:{" "}
					<span className="font-semibold">{currencyFormatter.format(approvedTotal)}</span>
				</p>

				{undecided > 0 ? (
					<Alert
						type="banner"
						variant="info"
						title={`Decide every line to ${approveLabel.toLowerCase()}`}
						description={`${undecided} line${undecided === 1 ? " is" : "s are"} still undecided. Use Approve / Reject on each line, or "Approve all remaining".`}
					/>
				) : allRejected ? (
					<Alert
						type="banner"
						variant="warning"
						title="Every line is rejected"
						description="Reject the whole claim instead, or send it back for clarification."
					/>
				) : null}

				<TextareaInput
					label="Reason / comments"
					placeholder={
						canClarify
							? "Reason for your decision, or what the retiree should correct"
							: "Reason for your decision"
					}
					value={reason}
					maxLength={MAX_REASON_LENGTH}
					required
					error={reasonError}
					disabled={decisionLoading}
					onChange={(event) => {
						setReason(event.target.value);
						if (reasonError) setReasonError(undefined);
					}}
				/>

				{pending ? (
					<div className="flex flex-col gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
						<p className="text-sm text-iron">{confirmText[pending]}</p>
						<div className="flex flex-wrap justify-end gap-2">
							<Button
								type="button"
								text="Cancel"
								size="sm"
								appearance="standard"
								variant="outline"
								disabled={decisionLoading}
								onClick={() => setPending(null)}
							/>
							<Button
								type="button"
								text={
									decisionLoading
										? "Sending…"
										: pending === "APPROVE"
											? approveLabel
											: pending === "REJECT"
												? "Reject claim"
												: "Send for clarification"
								}
								size="sm"
								appearance="standard"
								variant={
									pending === "APPROVE"
										? "success"
										: pending === "REJECT"
											? "danger"
											: "warning"
								}
								disabled={decisionLoading}
								onClick={() => void confirm()}
							/>
						</div>
					</div>
				) : (
					<div
						className={`flex gap-2 ${card ? "flex-col [&_button]:w-full" : "flex-col-reverse sm:flex-row sm:items-center sm:justify-between"}`}
					>
						{!card && onBack ? (
							<Button
								type="button"
								text="Back"
								Icon={ArrowLeft}
								size="sm"
								appearance="standard"
								variant="outline"
								disabled={decisionLoading}
								onClick={onBack}
							/>
						) : null}
						<div className={`flex gap-2 ${card ? "flex-col" : "flex-col sm:flex-row"}`}>
							{canApprove ? (
								<Button
									type="button"
									text={approveLabel}
									Icon={BadgeCheck}
									size="sm"
									appearance="standard"
									variant="success"
									disabled={decisionLoading || !canCompleteStage}
									isTooltip={
										!canCompleteStage
											? undecided > 0
												? "Approve or reject every line first."
												: "At least one line must be approved."
											: undefined
									}
									onClick={() => ask("APPROVE")}
								/>
							) : null}
							{canApprove ? (
								<Button
									type="button"
									text="Reject claim"
									Icon={CircleX}
									size="sm"
									appearance="standard"
									variant="danger-soft"
									disabled={decisionLoading}
									onClick={() => ask("REJECT")}
								/>
							) : null}
							{canClarify ? (
								<Button
									type="button"
									text="Send for clarification"
									Icon={MessageSquareWarning}
									size="sm"
									appearance="standard"
									variant="warning-soft"
									disabled={decisionLoading}
									onClick={() => ask("CLARIFY")}
								/>
							) : null}
						</div>
					</div>
				)}
			</div>
		</section>
	);
};

export default ClaimDecisionPanel;
