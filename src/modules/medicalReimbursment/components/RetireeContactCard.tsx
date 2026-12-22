import { Contact } from "lucide-react";

import { Badge } from "../../../components/common/Badge";
import Card from "../../../components/common/Card";
import { COVERAGE_OPTIONS } from "../hooks/useReimbursementClaimForm";
import type { RetireeProfile } from "../types/medicalClaimListing.types";
import type { ReimbursementClaimFormValues } from "../types/reimbursementClaim.types";

const Field = ({
	label,
	value,
	multiline = false,
}: {
	label: string;
	value?: string | null;
	multiline?: boolean;
}) => (
	<div className="min-w-0">
		<dt className="text-xs text-muted">{label}</dt>
		<dd
			className={`text-sm text-iron-dark ${multiline ? "whitespace-normal break-words" : "truncate"}`}
			title={value ?? undefined}
		>
			{value?.trim() ? value : "—"}
		</dd>
	</div>
);

/** Stored as YYYY-MM-DD; shown as DD-MM-YYYY. Anything else is shown as it is. */
const formatDob = (value?: string | null): string | null => {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
	return match ? `${match[3]}-${match[2]}-${match[1]}` : (value ?? null);
};

type EmployeeDetailsCardProps = {
	/** The claim's employee fields (name, ticket, grade, location, coverage). */
	values?: Partial<ReimbursementClaimFormValues> | null;
	/** The retiree's profile (contacts + address). */
	profile?: RetireeProfile | null;
};

/**
 * Staff claim page: ONE place for the employee — the claim's employee fields
 * and the retiree's contact details. The claim form below does not repeat
 * them (ReimbursementClaimForm hideEmployeeDetails).
 */
export const RetireeContactCard = ({ values, profile }: EmployeeDetailsCardProps) => {
	if (!values && !profile) return null;
	const coverage = values?.coverageType
		? (COVERAGE_OPTIONS.find((option) => option.value === values.coverageType)?.label ??
			values.coverageType)
		: null;
	const spouseCovered = values?.coverageType === "SPOUSE" || values?.coverageType === "BOTH";

	return (
		<Card
			accordion
			defaultExpanded
			title={
				<span className="inline-flex items-center gap-2 text-sm font-semibold text-iron-dark">
					<Contact size={16} aria-hidden="true" />
					Employee details
					{profile ? (
						profile.isComplete ? (
							<Badge variant="success" text="Profile complete" size="sm" />
						) : (
							<Badge variant="warning" text="Profile incomplete" size="sm" />
						)
					) : null}
				</span>
			}
		>
			<dl className="grid grid-cols-1 gap-3 px-4.5 pb-4 sm:grid-cols-2 xl:grid-cols-4">
				<Field label="Name of employee" value={values?.employeeName} />
				<Field label="Ticket number" value={values?.ticketNumber} />
				<Field label="Grade" value={values?.grade} />
				<Field label="Location" value={values?.location} />
				<Field label="Coverage" value={coverage} />
				{spouseCovered ? <Field label="Spouse name" value={values?.spouseName} /> : null}
				{profile ? (
					<>
						<Field label="Mobile" value={profile.mobile} />
						<Field label="Alternate mobile" value={profile.alternateMobile} />
						<Field label="Email" value={profile.email} />
						<Field label="Alternate email" value={profile.alternateEmail} />
						<Field label="Date of birth" value={formatDob(profile.dateOfBirth)} />
						<div className="sm:col-span-2 xl:col-span-4">
							<Field label="Residential address" value={profile.residentialAddress} multiline />
						</div>
						{profile.spouseCovered ? (
							<>
								<Field label="Spouse mobile" value={profile.spouseMobile} />
								<Field label="Spouse email" value={profile.spouseEmail} />
							</>
						) : null}
						{!profile.isComplete && profile.missing.length ? (
							<p className="text-xs text-amber-700 sm:col-span-2 xl:col-span-4">
								Missing: {profile.missing.join(", ")}.
							</p>
						) : null}
					</>
				) : null}
			</dl>
		</Card>
	);
};

export default RetireeContactCard;
