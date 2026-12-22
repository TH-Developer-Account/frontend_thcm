import { useState } from "react";
import { CircleCheck, Save, Send } from "lucide-react";
import TextareaInput from "../forms/TextareaInput";
import Button from "../common/Button";
import Card from "../common/Card";

// "approver" → Back | reason (fills the row) | Clarify + Approve
// "proposer" → Back | Accept & Close / Send Back / Submit (no reason box)
export type ApprovalActionsBarVariant = "approver" | "proposer";

// How the approver variant is laid out:
//   "bar"  → one row (page footers) — the original layout
//   "card" → stacked card with a heading, for side columns
export type ApprovalActionsBarLayout = "bar" | "card";

export type ApprovalActionsBarProps = {
  // When omitted, the bar picks "approver" if Approve or Clarify is
  // available and "proposer" otherwise — so existing callers that don't
  // pass a variant keep working.
  variant?: ApprovalActionsBarVariant;

  // Approver variant only. Defaults to "bar" so existing callers are
  // unaffected.
  layout?: ApprovalActionsBarLayout;
  // Card layout only: small label, heading and optional second line.
  eyebrow?: string;
  title?: string;
  subtitle?: string;

  onBack?: () => void;
  showBack?: boolean;

  // Approver-only actions. All three require a written reason by default.
  canApprove?: boolean;
  canClarify?: boolean;
  canReject?: boolean;
  onApprove?: (reason: string) => void | Promise<void>;
  onClarify?: (reason: string) => void | Promise<void>;
  // Always requires a reason — there is no reject-without-reason mode,
  // unlike Approve (see approveRequiresReason below).
  onReject?: (reason: string) => void | Promise<void>;

  // Set false when Approve needs no comment (e.g. validating a report —
  // only the clarification needs one). Defaults to true.
  approveRequiresReason?: boolean;

  // Keeps Approve visible but disabled (e.g. "approve every line item
  // first"). Optional — existing callers are unaffected.
  approveDisabled?: boolean;
  // Why Approve is disabled: shown on hover of the (i) icon next to the
  // button and as the button's tooltip.
  approveDisabledReason?: string;

  // Proposer/creator-only actions. No reason.
  canSendBack?: boolean;
  onSendBack?: () => void | Promise<void>;

  canAcceptAndClose?: boolean;
  onAcceptAndClose?: () => void | Promise<void>;

  canSubmit?: boolean;
  onSubmit?: () => void | Promise<void>;

  // Proposer variant only — OPT-IN, both default to off so no existing
  // caller changes. Used by "create" pages that need Cancel / Save draft
  // next to Submit (e.g. the CPP request page).
  canCancel?: boolean;
  onCancel?: () => void | Promise<void>;
  canSaveDraft?: boolean;
  onSaveDraft?: () => void | Promise<void>;

  loading?: boolean;
  // Approve/Clarify stay disabled until the trimmed reason reaches this
  // length. Defaults to 3 to match the workflow API's validation, so the
  // rule is visible up front instead of surfacing as an error toast.
  // Always treated as at least 1 — a reason is mandatory either way.
  minReasonLength?: number;
  maxReasonLength?: number;

  approveLabel?: string;
  clarifyLabel?: string;
  rejectLabel?: string;
  sendBackLabel?: string;
  acceptAndCloseLabel?: string;
  submitLabel?: string;
  backLabel?: string;
  cancelLabel?: string;
  saveDraftLabel?: string;

  reasonLabel?: string;
  reasonPlaceholder?: string;
};

const DEFAULT_MIN_REASON_LENGTH = 3;
const DEFAULT_MAX_REASON_LENGTH = 1000;

const pluralizeCharacters = (count: number) =>
  `${count} character${count === 1 ? "" : "s"}`;

const getReasonHint = (
  length: number,
  minLength: number,
  maxLength: number,
): string => {
  if (length === 0) {
    return `Enter at least ${pluralizeCharacters(minLength)}.`;
  }

  if (length < minLength) {
    return `${pluralizeCharacters(minLength - length)} more needed.`;
  }

  return `${length}/${maxLength}`;
};

const ApprovalActionsBar = ({
  variant,
  layout = "bar",
  eyebrow = "Your decision",
  title = "Awaiting your approval",
  subtitle,
  onBack,
  showBack = true,
  canApprove = false,
  canClarify = false,
  canReject = false,
  onApprove,
  onClarify,
  onReject,
  approveRequiresReason = true,
  approveDisabled = false,
  approveDisabledReason,
  canSendBack = false,
  onSendBack,
  canAcceptAndClose = false,
  onAcceptAndClose,
  canSubmit = false,
  onSubmit,
  canCancel = false,
  onCancel,
  canSaveDraft = false,
  onSaveDraft,
  loading = false,
  minReasonLength = DEFAULT_MIN_REASON_LENGTH,
  maxReasonLength = DEFAULT_MAX_REASON_LENGTH,
  approveLabel = "Approve",
  clarifyLabel = "Send for Clarification",
  rejectLabel = "Reject",
  sendBackLabel = "Send Back to Vendor",
  acceptAndCloseLabel = "Accept & Close",
  submitLabel = "Final Submit",
  backLabel = "Back",
  cancelLabel = "Cancel",
  saveDraftLabel = "Save draft",
  reasonLabel = "",
  reasonPlaceholder = "Add a reason more than 2 characters",
}: ApprovalActionsBarProps) => {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const showApprove = canApprove && typeof onApprove === "function";
  const showClarify = canClarify && typeof onClarify === "function";
  const showReject = canReject && typeof onReject === "function";
  const showSendBack = canSendBack && typeof onSendBack === "function";
  const showAcceptAndClose =
    canAcceptAndClose && typeof onAcceptAndClose === "function";
  const showSubmit = canSubmit && typeof onSubmit === "function";
  const showCancel = canCancel && typeof onCancel === "function";
  const showSaveDraft = canSaveDraft && typeof onSaveDraft === "function";

  const resolvedVariant: ApprovalActionsBarVariant =
    variant ?? (showApprove || showClarify ? "approver" : "proposer");

  const isApproverView = resolvedVariant === "approver";

  const hasAnyAction = isApproverView
    ? showApprove || showClarify || showReject
    : showSendBack ||
      showAcceptAndClose ||
      showSubmit ||
      showCancel ||
      showSaveDraft;

  if (!hasAnyAction && !showBack) return null;

  const trimmedReason = reason.trim();
  const isBusy = loading || submitting;

  const requiredReasonLength = Math.min(
    Math.max(1, minReasonLength),
    maxReasonLength,
  );
  const reasonLength = trimmedReason.length;
  const isReasonValid = reasonLength >= requiredReasonLength;
  const reasonHint = getReasonHint(
    reasonLength,
    requiredReasonLength,
    maxReasonLength,
  );

  // Clarify and Reject always need a reason; Approve only when
  // approveRequiresReason.
  const submitReason = async (action: "approve" | "clarify" | "reject") => {
    if (isBusy) return;
    if (action === "approve" && approveDisabled) return;
    const needsReason = action !== "approve" || approveRequiresReason;
    if (needsReason && !isReasonValid) return;

    setSubmitting(true);
    try {
      if (action === "approve") {
        await onApprove?.(approveRequiresReason ? trimmedReason : "");
      } else if (action === "clarify") {
        await onClarify?.(trimmedReason);
      } else {
        await onReject?.(trimmedReason);
      }
      setReason("");
    } finally {
      setSubmitting(false);
    }
  };

  const backButton = showBack ? (
    <Button
      type="button"
      text={backLabel}
      size="sm"
      appearance="standard"
      variant="outline"
      onClick={onBack}
      disabled={isBusy}
    />
  ) : (
    <span />
  );

  const clarifyButton = showClarify ? (
    <Button
      type="button"
      text={clarifyLabel}
      size="sm"
      appearance="standard"
      variant="outline"
      disabled={isBusy || !isReasonValid}
      onClick={() => void submitReason("clarify")}
    />
  ) : null;

  // Styled the same as Clarify (variant="outline") rather than a dedicated
  // destructive variant — none is confirmed on this Button component.
  const rejectButton = showReject ? (
    <Button
      type="button"
      text={rejectLabel}
      size="sm"
      appearance="standard"
      variant="outline"
      disabled={isBusy || !isReasonValid}
      onClick={() => void submitReason("reject")}
    />
  ) : null;

  const approveButton = showApprove ? (
    <span className="flex w-full items-center gap-1.5">
      <Button
        type="button"
        text={approveLabel}
        size="sm"
        appearance="standard"
        variant="brand"
        isTooltip={approveDisabled ? approveDisabledReason : undefined}
        disabled={
          isBusy || (approveRequiresReason && !isReasonValid) || approveDisabled
        }
        onClick={() => void submitReason("approve")}
      />
      {/* {approveDisabled && approveDisabledReason ? (
				<InfoTip text={approveDisabledReason} />
			) : null} */}
    </span>
  ) : null;

  /* ---------------- Approver · card layout (side column) ---------------- */
  if (isApproverView && layout === "card") {
    return (
      <Card
        accordion
        defaultExpanded
        title={
          <div className="approval-decision-card-head pb-2">
            <span className="approval-decision-card-eyebrow">{eyebrow}</span>
            <h3 className="approval-decision-card-title">{title}</h3>
            {subtitle ? (
              <p className="approval-decision-card-subtitle">{subtitle}</p>
            ) : null}
          </div>
        }
      >
        <section aria-label={eyebrow} aria-busy={isBusy}>
          <TextareaInput
            name="approval-action-reason"
            label={reasonLabel || "Reason"}
            value={reason}
            placeholder={reasonPlaceholder}
            rows={3}
            disabled={isBusy}
            minLength={requiredReasonLength}
            maxLength={maxReasonLength}
            required={approveRequiresReason}
            helperText={reasonHint}
            success={isReasonValid}
            onChange={(event) => setReason(event.target.value)}
          />

          {/* Approve on top, then Reject, then Clarify — all full width. */}
          <div className="approval-decision-card-actions mt-2">
            {approveButton}
            {rejectButton}
            {clarifyButton}
          </div>
        </section>
      </Card>
    );
  }

  /* ---------------- Approver · bar layout (original) ---------------- */
  if (isApproverView) {
    return (
      <div className="approval-actions-bar approval-actions-bar--approver">
        {backButton}

        {hasAnyAction ? (
          <>
            <div className="approval-reason-inline">
              <TextareaInput
                name="approval-action-reason"
                label={reasonLabel}
                value={reason}
                placeholder={reasonPlaceholder}
                rows={1}
                disabled={isBusy}
                minLength={requiredReasonLength}
                maxLength={maxReasonLength}
                required={approveRequiresReason}
                helperText={reasonHint}
                success={isReasonValid}
                onChange={(event) => setReason(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                  }
                }}
              />
            </div>

            <div className="approval-actions-bar-end">
              {clarifyButton}
              {rejectButton}
              {approveButton}
            </div>
          </>
        ) : null}
      </div>
    );
  }

  /* ---------------------------- Proposer variant ---------------------------- */
  return (
    <div className="approval-actions-bar approval-actions-bar--proposer">
      {backButton}

      <div className="approval-actions-bar-end">
        {showCancel ? (
          <Button
            type="button"
            text={cancelLabel}
            size="sm"
            appearance="standard"
            variant="outline"
            disabled={isBusy}
            onClick={() => void onCancel?.()}
          />
        ) : null}

        {showSaveDraft ? (
          <Button
            type="button"
            text={saveDraftLabel}
            size="sm"
            appearance="standard"
            variant="outline"
            Icon={Save}
            disabled={isBusy}
            onClick={() => void onSaveDraft?.()}
          />
        ) : null}

        {showAcceptAndClose ? (
          <Button
            type="button"
            text={acceptAndCloseLabel}
            size="sm"
            Icon={CircleCheck}
            appearance="standard"
            variant="brand"
            disabled={isBusy}
            onClick={() => void onAcceptAndClose?.()}
          />
        ) : null}

        {showSendBack ? (
          <Button
            type="button"
            text={sendBackLabel}
            size="sm"
            appearance="standard"
            variant="outline"
            Icon={Send}
            disabled={isBusy}
            onClick={() => void onSendBack?.()}
          />
        ) : null}

        {showSubmit ? (
          <Button
            type="button"
            text={submitLabel}
            size="sm"
            appearance="standard"
            variant="brand"
            Icon={showSaveDraft ? Send : Save}
            disabled={isBusy}
            onClick={() => void onSubmit?.()}
          />
        ) : null}
      </div>
    </div>
  );
};

export default ApprovalActionsBar;
