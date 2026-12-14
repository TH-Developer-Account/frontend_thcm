import {
	currencyFormatter,
	useReimbursementClaimFormContext,
} from "../hooks/useReimbursementClaimForm";
import {
	DENTAL_CLAIM_HEAD,
	HEALTH_CHECKUP_CLAIM_HEAD,
} from "../utils/claimHead.constants";

const format = (amount: number) => currencyFormatter.format(amount);
const round2 = (value: number) => Math.round(value * 100) / 100;

const Line = ({
	label,
	value,
	valueClassName = "text-iron-dark",
}: {
	label: string;
	value: string;
	valueClassName?: string;
}) => (
	<div className="flex items-baseline justify-between gap-3 py-0.5 text-[13px] text-iron">
		<span>{label}</span>
		<span className={`font-semibold tabular-nums ${valueClassName}`}>
			{value}
		</span>
	</div>
);

type EligibilitySubLimitsProps = {
	/** Spacing / border classes from the place it is used in. */
	className?: string;
};

/**
 * EG sub-limits (dental, health check-up, spectacles). They sit inside the
 * non-hospitalisation limit. Each capped head shows what is already used; when
 * this claim has bills for it, the lines below show what this claim takes and
 * what is left after it. The figures use the same numbers as the add-time
 * check, so the panel and the error message never disagree.
 * Renders nothing for grades without sub-limits.
 */
const EligibilitySubLimits = ({ className = "" }: EligibilitySubLimitsProps) => {
	const { subLimits, savedClaims } = useReimbursementClaimFormContext();
	if (!subLimits) return null;

	const claimingFor = (head: string) =>
		round2(
			savedClaims
				.filter((item) => item.claimHead === head)
				.reduce((total, item) => total + (Number(item.amount) || 0), 0),
		);
	const rows = [
		{
			label: "Dental",
			bucket: subLimits.dental,
			claiming: claimingFor(DENTAL_CLAIM_HEAD),
		},
		{
			label: "Health check-up",
			bucket: subLimits.healthCheckup,
			claiming: claimingFor(HEALTH_CHECKUP_CLAIM_HEAD),
		},
	];
	const { blockedPatients, perPersonCap } = subLimits.ophthalmic;
	const blockedLabel = blockedPatients
		.map((patient) => (patient === "SELF" ? "self" : "spouse"))
		.join(" and ");

	return (
		<section aria-label="Sub-limits" className={className}>
			<p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">
				Sub-limits · included in the non-hospitalisation limit
			</p>
			{rows.map(({ label, bucket, claiming }) => {
				const left = round2(bucket.availableAmount - claiming);
				const over = left < -0.001;
				return (
					<div key={label}>
						<Line
							label={`${label} (max ${format(bucket.annualCap)})`}
							value={`${format(bucket.used)} used`}
						/>
						{claiming > 0 ? (
							<>
								<Line
									label="This claim"
									value={`− ${format(claiming)}`}
									valueClassName={over ? "text-red-700" : "text-orange-700"}
								/>
								<Line
									label={over ? "Over by" : "Left after this claim"}
									value={format(Math.abs(left))}
									valueClassName={over ? "text-red-700" : "text-iron-dark"}
								/>
							</>
						) : (
							<Line label="Available" value={format(bucket.availableAmount)} />
						)}
					</div>
				);
			})}
			<Line
				label={`Spectacles (${format(perPersonCap)} per person)`}
				value={blockedPatients.length ? `Used: ${blockedLabel}` : "Available"}
				valueClassName={
					blockedPatients.length ? "text-amber-700" : "text-iron-dark"
				}
			/>
			<p className="mt-1.5 text-xs text-muted">
				Spectacles can be claimed once in two financial years, per person.
			</p>
		</section>
	);
};

export default EligibilitySubLimits;
