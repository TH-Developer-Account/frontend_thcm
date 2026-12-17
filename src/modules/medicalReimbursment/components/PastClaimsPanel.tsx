import { History } from "lucide-react";

import { Badge } from "../../../components/common/Badge";
import {
	currencyFormatter,
	useReimbursementClaimFormContext,
} from "../hooks/useReimbursementClaimForm";
import { getStatusLabel } from "../utils/medicalClaimStatus.constants";
import type { PastClaim } from "../types/medicalClaimListing.types";

const formatDate = (value?: string | null) => {
	if (!value) return "—";
	const date = new Date(value);
	return Number.isNaN(date.getTime())
		? "—"
		: date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

type PastClaimsListProps = {
	claims: PastClaim[];
	emptyMessage?: string;
};

/** Plain list of a retiree's other claims: no balance, no limits. */
export const PastClaimsList = ({
	claims,
	emptyMessage = "No earlier claims.",
}: PastClaimsListProps) =>
	claims.length === 0 ? (
		<p className="text-sm text-muted">{emptyMessage}</p>
	) : (
		<ul className="flex flex-col divide-y divide-slate-200" aria-label="Past claims">
			{claims.map((claim) => (
				<li key={claim.id} className="flex items-start justify-between gap-3 py-2">
					<div className="min-w-0">
						<p className="truncate text-sm font-medium text-iron-dark">
							{claim.referenceNumber}
						</p>
						<p className="text-xs text-muted">
							{formatDate(claim.submittedAt ?? claim.created_at)} · {claim.billCount} bill
							{claim.billCount === 1 ? "" : "s"}
							{claim.rejectedBillCount
								? ` · ${claim.rejectedBillCount} rejected`
								: ""}
						</p>
					</div>
					<div className="flex shrink-0 flex-col items-end gap-1">
						<Badge
							status={claim.status}
							text={claim.statusLabel || getStatusLabel(claim.status)}
							size="sm"
						/>
						<span className="text-xs tabular-nums text-iron">
							{claim.totalApproved !== null
								? `${currencyFormatter.format(claim.totalApproved)} approved`
								: `${currencyFormatter.format(claim.totalClaimed)} claimed`}
						</span>
					</div>
				</li>
			))}
		</ul>
	);

/**
 * MD grade (no limit): instead of a balance the retiree, HR and the approvers
 * see only the retiree's past claims (Dec 2026 decision).
 */
export const PastClaimsPanel = ({ className }: { className?: string }) => {
	const { pastClaims, eligibilityPeriodLabel } = useReimbursementClaimFormContext();

	return (
		<aside className={className} aria-label="Past claims">
			<div className="h-full overflow-hidden rounded-lg border border-slate-200 bg-white">
				<div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
					<h3 className="flex items-center gap-2 text-sm font-semibold text-iron-dark">
						<History size={16} aria-hidden="true" />
						Past claims
					</h3>
					<span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
						{eligibilityPeriodLabel}
					</span>
				</div>
				<div className="flex flex-col gap-3 p-5">
					<PastClaimsList claims={pastClaims} />
				</div>
			</div>
		</aside>
	);
};

export default PastClaimsPanel;
