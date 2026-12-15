import type { ChangeEvent } from "react";

import Checkbox from "../../../components/forms/Checkbox";
import FormInput from "../../../components/forms/FormInput";

import type {
	EnrollmentFormErrors,
	EnrollmentFormValues,
} from "../types/medicalEnrollment.types";

type Props = {
	values: EnrollmentFormValues;
	errors: EnrollmentFormErrors;
	onChange: <K extends keyof EnrollmentFormValues>(
		field: K,
		value: EnrollmentFormValues[K],
	) => void;
	/** Editing: the ticket number never changes. */
	ticketLocked?: boolean;
	/**
	 * Email and mobile are fixed once a claim has been started for the
	 * retiree. Only an administrator can correct them (separate dialog).
	 */
	contactLocked?: boolean;
	disabled?: boolean;
	className?: string;
};

/**
 * The retiree fields, shared by the "Single" tab of the import card and the
 * edit dialog. Ticket number, name, grade, email and mobile are required.
 */
export default function EnrollmentFields({
	values,
	errors,
	onChange,
	ticketLocked = false,
	contactLocked = false,
	disabled = false,
	className = "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4",
}: Props) {
	const text =
		(field: Exclude<keyof EnrollmentFormValues, "spouseCovered">) =>
		(event: ChangeEvent<HTMLInputElement>) =>
			onChange(field, event.target.value);

	return (
		<div className={className}>
			<FormInput
				label="Ticket Number"
				name="ticketNumber"
				value={values.ticketNumber}
				onChange={text("ticketNumber")}
				error={errors.ticketNumber}
				required
				disabled={disabled || ticketLocked}
				placeholder="e.g. RE10214"
				helperText={ticketLocked ? "The ticket number never changes." : undefined}
			/>
			<FormInput
				label="Employee Name"
				name="employeeName"
				value={values.employeeName}
				onChange={text("employeeName")}
				error={errors.employeeName}
				required
				disabled={disabled}
				autoComplete="off"
			/>
			<FormInput
				label="Email"
				name="email"
				type="email"
				value={values.email}
				onChange={text("email")}
				error={errors.email}
				required
				disabled={disabled || contactLocked}
				helperText={
					contactLocked
						? "Fixed once a claim is started. Ask an administrator to change it."
						: "The claim link is sent here. It can't be changed after initiation."
				}
			/>
			<FormInput
				label="Mobile"
				name="mobile"
				value={values.mobile}
				onChange={text("mobile")}
				error={errors.mobile}
				required
				disabled={disabled || contactLocked}
				maxLength={15}
				helperText={
					contactLocked
						? "Fixed once a claim is started. Ask an administrator to change it."
						: "10-digit number starting 6-9. It is the retiree's login and can't be changed after initiation."
				}
			/>
			<FormInput
				label="Grade"
				name="grade"
				value={values.grade}
				onChange={text("grade")}
				error={errors.grade}
				required
				disabled={disabled}
				placeholder="e.g. EG-1A"
				helperText="Decides the yearly limit."
			/>
			<FormInput
				label="Location"
				name="location"
				value={values.location}
				onChange={text("location")}
				optional
				disabled={disabled}
			/>
			<FormInput
				label="Premium Amount"
				name="premiumAmount"
				value={values.premiumAmount}
				onChange={text("premiumAmount")}
				error={errors.premiumAmount}
				optional
				disabled={disabled}
				inputMode="decimal"
			/>
			<div className="flex flex-col justify-end gap-2">
				<Checkbox
					name="spouseCovered"
					label="Spouse premium paid (spouse covered)"
					checked={values.spouseCovered}
					disabled={disabled}
					onChange={(checked) => onChange("spouseCovered", checked)}
					helperText="Spouse claims are allowed only when this is ticked."
				/>
			</div>
			{values.spouseCovered ? (
				<>
					<FormInput
						label="Spouse Name"
						name="spouseName"
						value={values.spouseName}
						onChange={text("spouseName")}
						error={errors.spouseName}
						optional
						disabled={disabled}
					/>
					<FormInput
						label="Spouse Premium Amount"
						name="spousePremiumAmount"
						value={values.spousePremiumAmount}
						onChange={text("spousePremiumAmount")}
						error={errors.spousePremiumAmount}
						optional
						disabled={disabled}
						inputMode="decimal"
					/>
				</>
			) : null}
		</div>
	);
}
