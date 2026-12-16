import { Alert } from "../../../components/common/Alert";
import type { ReactNode } from "react";
import { Info } from "lucide-react";

import Card from "../../../components/common/Card";
import {
	currencyFormatter,
	resolveApprovedAmount,
	useReimbursementClaimFormContext,
} from "../hooks/useReimbursementClaimForm";
import { HOSPITALISATION_CLAIM_HEAD } from "../utils/claimHead.constants";
import EligibilitySubLimits from "./EligibilitySubLimits";
import PastClaimsPanel from "./PastClaimsPanel";

type Tone = "ok" | "low" | "over";

const TONE_TEXT: Record<Tone, string> = {
	ok: "text-iron-dark",
	low: "text-amber-600",
	over: "text-red-600",
};

const TONE_FILL: Record<Tone, string> = {
	ok: "bg-accent-500",
	low: "bg-amber-500",
	over: "bg-red-500",
};

const clamp = (value: number, max = 100) => Math.max(0, Math.min(value, max));
const round2 = (value: number) => Math.round(value * 100) / 100;

const Row = ({
	label,
	value,
	valueClassName = "text-iron-dark",
	muted = false,
}: {
	label: string;
	value: string;
	valueClassName?: string;
	muted?: boolean;
}) => (
	<div
		className={`flex items-baseline justify-between gap-3 py-0.5 text-[13px] ${
			muted ? "text-muted" : "text-iron"
		}`}
	>
		<span>{label}</span>
		<span className={`font-semibold tabular-nums ${valueClassName}`}>
			{value}
		</span>
	</div>
);

const Legend = ({ swatch, label }: { swatch: string; label: string }) => (
	<span className="inline-flex items-center gap-1">
		<span
			aria-hidden="true"
			className={`inline-block size-2 rounded-full ${swatch}`}
		/>
		{label}
	</span>
);

type Bucket = {
	title: string;
	/** One line saying what the bucket covers. */
	covers: string;
	/** Left border colour that tells the two buckets apart. */
	accent: string;
	limit: number;
	settled: number;
	held: number;
	claiming: number;
	approved: number;
	/** Available before this claim (limit - settled - held). */
	remaining: number;
	balanceAfter: number;
	isOverLimit: boolean;
	emptyMessage: string;
};

const toneOf = (bucket: Bucket): Tone =>
	bucket.isOverLimit
		? "over"
		: bucket.claiming > 0 && bucket.balanceAfter < bucket.remaining * 0.25
			? "low"
			: "ok";

/** Top strip: how much is still available in each bucket. */
const SummaryTile = ({ bucket }: { bucket: Bucket }) => (
	<div
		className={`min-w-0 rounded-md border border-slate-200 border-l-4 bg-slate-50 px-3 py-2.5 ${bucket.accent}`}
	>
		<p className="truncate text-[11px] font-medium uppercase tracking-wide text-muted">
			{bucket.title}
		</p>
		<p
			className={`mt-0.5 text-lg font-semibold tabular-nums leading-tight ${TONE_TEXT[toneOf(bucket)]}`}
		>
			{currencyFormatter.format(bucket.remaining)}
		</p>
		<p className="text-xs text-muted">
			available of {currencyFormatter.format(bucket.limit)}
		</p>
	</div>
);

/** One bucket, laid out as limit - past - pending - this claim = remaining. */
const BucketSection = ({
	bucket,
	children,
}: {
	bucket: Bucket;
	children?: ReactNode;
}) => {
	const format = (amount: number) => currencyFormatter.format(amount);
	const tone = toneOf(bucket);
	const { limit, settled, held, claiming } = bucket;

	const settledPct = limit > 0 ? clamp((settled / limit) * 100) : 0;
	const heldPct = limit > 0 ? clamp((held / limit) * 100, 100 - settledPct) : 0;
	const room = 100 - settledPct - heldPct;
	const claimPct =
		tone === "over"
			? room
			: limit > 0
				? clamp(Math.min((claiming / limit) * 100, room))
				: 0;

	return (
		<section
			aria-label={bucket.title}
			className={`rounded-md border border-slate-200 border-l-4 px-4 py-3 ${bucket.accent}`}
		>
			<div className="mb-2 flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h4 className="text-sm font-semibold text-iron-dark">
						{bucket.title}
					</h4>
					<p className="text-xs text-muted">{bucket.covers}</p>
				</div>
				{tone === "over" ? (
					<span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
						Over limit
					</span>
				) : null}
			</div>

			<Row label="Limit" value={format(limit)} />
			<Row label="Past claims" value={`− ${format(settled)}`} />
			{held > 0 ? (
				<Row
					label="Pending in other claims"
					value={`− ${format(held)}`}
					valueClassName="text-blue-700"
				/>
			) : null}
			<Row
				label="This claim"
				value={`− ${format(claiming)}`}
				valueClassName={tone === "over" ? "text-red-700" : "text-orange-700"}
			/>
			{bucket.approved > 0 ? (
				<Row
					muted
					label="Of which approved"
					value={format(bucket.approved)}
					valueClassName="text-emerald-700"
				/>
			) : null}

			<div
				role="img"
				aria-label={
					tone === "over"
						? `${bucket.title}: this claim is above the available limit`
						: `${bucket.title}: ${Math.round(settledPct + heldPct + claimPct)}% used or claimed`
				}
				className={`my-2 flex h-2 overflow-hidden rounded-full ${
					tone === "over" ? "bg-red-100" : "bg-slate-200"
				}`}
			>
				<span className="bg-slate-700" style={{ width: `${settledPct}%` }} />
				<span className="bg-blue-400" style={{ width: `${heldPct}%` }} />
				<span className={TONE_FILL[tone]} style={{ width: `${claimPct}%` }} />
			</div>

			<div className="flex items-baseline justify-between gap-3 border-t border-dashed border-slate-300 pt-2">
				<span className="text-sm text-iron">
					{tone === "over" ? "Over by" : "Remaining after this claim"}
				</span>
				<span
					className={`text-base font-bold tabular-nums ${
						tone === "over" ? "text-red-700" : TONE_TEXT[tone]
					}`}
				>
					{format(Math.abs(bucket.balanceAfter))}
				</span>
			</div>

			{tone === "over" ? (
				<Alert
					type="banner"
					variant="error"
					className="mt-2"
					title={`This claim exceeds the available limit by ${format(-bucket.balanceAfter)}.`}
				/>
			) : tone === "low" ? (
				<Alert
					type="banner"
					variant="warning"
					className="mt-2"
					title={`Only ${format(bucket.balanceAfter)} will remain after this claim.`}
				/>
			) : (
				<p role="status" className="mt-2 text-xs text-muted">
					{claiming > 0
						? `${format(bucket.balanceAfter)} will remain after this claim.`
						: bucket.emptyMessage}
				</p>
			)}

			{children}
		</section>
	);
};

type EligibilitySidePanelProps = {
	className?: string;
};

const PanelMessage = ({
	className,
	periodLabel,
	children,
}: {
	className?: string;
	periodLabel: string;
	children: string;
}) => (
	<aside className={className} aria-label="Eligibility">
		<Card
			title={
				<span className="text-base font-semibold text-iron-dark">
					Eligibility · {periodLabel}
				</span>
			}
		>
			<p className="flex items-start gap-2 px-4.5 pb-4 text-sm text-iron">
				<Info aria-hidden="true" className="mt-0.5 shrink-0" size={16} />
				{children}
			</p>
		</Card>
	</aside>
);

/**
 * "Eligibility" panel shown next to the claim form. The two limits are kept
 * apart so nobody mixes them up:
 *   top     — available now: Non-hospitalisation | Hospitalisation (EG only)
 *   below   — one block per limit: limit, past claims, pending in other
 *             claims, this claim, approved, remaining. Dental / health
 *             check-up / spectacles sit under non-hospitalisation because
 *             they are part of that limit.
 * A bill counts against exactly one limit: hospitalisation bills against the
 * hospitalisation limit, every other head against non-hospitalisation. Same
 * numbers for the claimant and THCM users; indicative only — the server
 * recomputes eligibility on every submit.
 */
export const EligibilitySidePanel = ({
	className,
}: EligibilitySidePanelProps) => {
	const {
		selectedGrade,
		resolvedEligibleAmount,
		settledAmount,
		standardTotal,
		savedClaims,
		heldAmount,
		eligibility,
		hospitalisation,
		eligibilityPeriodLabel,
		isReadOnly,
		isUnlimited,
	} = useReimbursementClaimFormContext();

	// MD grade: no limit, so no balance at all — only the past claims.
	if (isUnlimited) return <PastClaimsPanel className={className} />;

	if (!selectedGrade) {
		return (
			<PanelMessage className={className} periodLabel={eligibilityPeriodLabel}>
				{isReadOnly
					? "No grade has been selected for this claim yet."
					: "Select a grade to see your eligibility and remaining balance."}
			</PanelMessage>
		);
	}

	if (resolvedEligibleAmount === null) {
		return (
			<PanelMessage className={className} periodLabel={eligibilityPeriodLabel}>
				{`The annual limit for grade ${selectedGrade.label} isn't configured yet. HR will confirm your eligibility while reviewing the claim.`}
			</PanelMessage>
		);
	}

	// Sum of the line items the approver has approved so far, per limit.
	const approvedIn = (hospitalisationBills: boolean) =>
		round2(
			savedClaims.reduce(
				(total, item) =>
					item.approvalStatus === "APPROVED" &&
					(item.claimHead === HOSPITALISATION_CLAIM_HEAD) ===
						hospitalisationBills
						? total + (Number(resolveApprovedAmount(item)) || 0)
						: total,
				0,
			),
		);

	const nonHospitalisation: Bucket = {
		title: hospitalisation ? "Non-hospitalisation" : "Eligibility limit",
		covers: hospitalisation
			? "OPD, dental, spectacles, health check-up and other bills"
			: "All bills for this grade",
		accent: "border-l-accent-500",
		limit: resolvedEligibleAmount,
		settled: settledAmount,
		held: heldAmount,
		claiming: standardTotal,
		approved: approvedIn(false),
		remaining: eligibility.remaining,
		balanceAfter: eligibility.balanceAfter,
		isOverLimit: eligibility.isOverLimit,
		emptyMessage: "Add bills to see how this claim affects the balance.",
	};

	const hospitalisationBucket: Bucket | null = hospitalisation
		? {
				title: "Hospitalisation",
				covers: "Hospital stay and treatment bills (EG grades only)",
				accent: "border-l-sky-500",
				limit: hospitalisation.cap,
				settled: hospitalisation.settled,
				held: hospitalisation.held,
				claiming: hospitalisation.claimingNow,
				approved: approvedIn(true),
				remaining: hospitalisation.remaining,
				balanceAfter: hospitalisation.balanceAfter,
				isOverLimit: hospitalisation.isOverLimit,
				emptyMessage: "Add a hospitalisation bill to see how it affects this limit.",
			}
		: null;

	return (
		<aside className={className} aria-label="Eligibility">
			<div className="h-full overflow-hidden rounded-lg border border-slate-200 bg-white">
				<div className="border-b border-slate-200 px-5 py-3.5">
					<div className="flex items-center justify-between gap-3">
						<h3 className="text-sm font-semibold text-iron-dark">
							Eligibility
						</h3>

						<span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
							{eligibilityPeriodLabel}
						</span>
					</div>
				</div>

				<div className="flex flex-col gap-3 p-5">
					<div
						className={`grid gap-3 ${hospitalisationBucket ? "grid-cols-2" : "grid-cols-1"}`}
					>
						<SummaryTile bucket={nonHospitalisation} />
						{hospitalisationBucket ? (
							<SummaryTile bucket={hospitalisationBucket} />
						) : null}
					</div>

					<div
						className={`grid grid-cols-1 items-start gap-3 ${
							hospitalisationBucket ? "lg:grid-cols-2" : ""
						}`}
					>
						<BucketSection bucket={nonHospitalisation}>
							<EligibilitySubLimits className="mt-3 border-t border-dashed border-slate-300 pt-3" />
						</BucketSection>

						{hospitalisationBucket ? (
							<BucketSection bucket={hospitalisationBucket} />
						) : null}
					</div>

					<div className="flex flex-wrap gap-4 text-xs text-iron">
						<Legend swatch="bg-slate-700" label="Past claims" />
						<Legend swatch="bg-blue-400" label="Pending in other claims" />
						<Legend swatch="bg-accent-500" label="This claim" />
					</div>

					{hospitalisationBucket ? (
						<p className="text-xs text-muted">
							The two limits are separate. A bill counts against only one of them.
						</p>
					) : null}
				</div>
			</div>
		</aside>
	);
};

export default EligibilitySidePanel;
