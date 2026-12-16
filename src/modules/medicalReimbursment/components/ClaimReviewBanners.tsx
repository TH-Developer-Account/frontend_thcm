import { Alert } from "../../../components/common/Alert";
import { currencyFormatter } from "../hooks/useReimbursementClaimForm";
import type {
	ClaimReviewContext,
	RejectedLine,
} from "../types/medicalClaimListing.types";
import { getClaimHeadLabel } from "../utils/claimHead.constants";
import {
	APPROVAL_SLA_WORKING_DAYS,
	formatDateTime,
} from "../utils/claimReview.constants";

type ClaimSlaBannerProps = {
	review?: ClaimReviewContext | null;
	/** The logged-in user decides this stage (wording changes). */
	isReviewer?: boolean;
};

/**
 * Approval SLA of the current stage: 3 working days from submission, and
 * again from the start of each stage. Overdue stages are escalated by email
 * once (hourly job); this banner just shows where it stands.
 */
export const ClaimSlaBanner = ({ review, isReviewer = false }: ClaimSlaBannerProps) => {
	const sla = review?.sla;
	if (!review || !sla) return null;
	const stage = review.stageName ?? `Stage ${review.stageOrder}`;
	const pendingWith = review.pendingApprovers.map((approver) => approver.name).join(", ");

	if (sla.overdue) {
		return (
			<Alert
				type="banner"
				variant="error"
				title={`Approval overdue at "${stage}"`}
				description={`Pending since ${formatDateTime(sla.startedAt)}; it was due by ${formatDateTime(sla.dueAt)} (${APPROVAL_SLA_WORKING_DAYS} working days).${
					review.escalatedTo
						? " It has been escalated by email."
						: " It will be escalated by email shortly."
				}${pendingWith ? ` Pending with ${pendingWith}.` : ""}`}
			/>
		);
	}

	return (
		<Alert
			type="banner"
			variant={sla.workingDaysLeft <= 1 ? "warning" : "info"}
			title={
				isReviewer
					? `Please decide by ${formatDateTime(sla.dueAt)}`
					: `With "${stage}"${pendingWith ? ` (${pendingWith})` : ""}`
			}
			description={`Each approval stage has ${APPROVAL_SLA_WORKING_DAYS} working days. ${sla.workingDaysLeft} working day${
				sla.workingDaysLeft === 1 ? "" : "s"
			} left; after ${formatDateTime(sla.dueAt)} the approval is escalated.`}
		/>
	);
};

type RejectedLinesBannerProps = {
	lines?: RejectedLine[];
	/** Claimant view: offer to start a fresh claim. */
	onStartNewClaim?: () => void;
};

/** Approved claim with rejected lines: they must be raised in a fresh claim. */
export const RejectedLinesBanner = ({ lines, onStartNewClaim }: RejectedLinesBannerProps) => {
	if (!lines?.length) return null;
	const total = lines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);
	return (
		<Alert
			type="banner"
			variant="warning"
			title={`${lines.length} bill${lines.length === 1 ? " was" : "s were"} rejected (${currencyFormatter.format(total)})`}
			description={
				onStartNewClaim
					? "The rest of the claim was approved. To claim the rejected bills again, create a fresh claim."
					: "The rest of the claim was approved. The retiree raises the rejected bills in a fresh claim."
			}
			primaryAction={
				onStartNewClaim ? { label: "Create a fresh claim", onClick: onStartNewClaim } : undefined
			}
		>
			<ul className="mt-1 list-disc pl-5 text-sm">
				{lines.map((line) => (
					<li key={line.id}>
						{line.billNo ? `Bill ${line.billNo}` : getClaimHeadLabel(line.claimHead)} —{" "}
						{currencyFormatter.format(Number(line.amount) || 0)}
						{line.remarks ? `: ${line.remarks}` : ""}
					</li>
				))}
			</ul>
		</Alert>
	);
};
