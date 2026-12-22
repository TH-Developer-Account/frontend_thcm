import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BellRing, Save, UserRound } from "lucide-react";

import { Alert } from "../../../components/common/Alert";
import Button from "../../../components/common/Button";
import Card from "../../../components/common/Card";
import Checkbox from "../../../components/forms/Checkbox";
import FormInput from "../../../components/forms/FormInput";
import TextareaInput from "../../../components/forms/TextareaInput";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import type {
	RetireeProfile,
	RetireeProfileInput,
} from "../types/medicalClaimListing.types";
import {
	isTmGrade,
	retireeProfileSchema,
	toProfileErrors,
} from "../utils/retireeProfile.schema";

type ProfileErrors = Partial<Record<keyof RetireeProfileInput, string>>;

type RetireeProfileFormProps = {
	profile: RetireeProfile;
	onSave: (input: RetireeProfileInput) => Promise<unknown>;
	/** Shown as the card title. */
	title?: string;
	/** "Action required" banner above the form (profile not complete yet). */
	showActionRequired?: boolean;
	/** Text of the save button. */
	saveLabel?: string;
	/** Mobile row: the guest portal renders a "Change" flow here; the public link shows it read-only. */
	mobileSlot?: ReactNode;
	/** Extra content under the fields (e.g. the "continue to claim" hint). */
	footerNote?: ReactNode;
	disabled?: boolean;
};

const EMPTY: RetireeProfileInput = {
	alternateMobile: "",
	residentialAddress: "",
	alternateEmail: "",
	spouseMobile: "",
	spouseEmail: "",
	dateOfBirth: "",
	spouseCovered: false,
	spouseName: "",
};

/** Server field errors arrive as [{ path, message }] (error.middleware). */
const serverFieldErrors = (error: unknown): ProfileErrors => {
	const list = (error as { response?: { data?: { errors?: Array<{ path: string; message: string }> } } })
		?.response?.data?.errors;
	if (!Array.isArray(list)) return {};
	return Object.fromEntries(list.map((item) => [item.path, item.message])) as ProfileErrors;
};

/**
 * Retiree profile (Dec 2026 change set, item 6). Name, ticket number and email
 * come from the enrolment and are read-only; alternate mobile, residential
 * address and alternate email are mandatory, and so are the spouse's mobile
 * and email when the spouse is covered.
 */
export const RetireeProfileForm = ({
	profile,
	onSave,
	title = "Your profile",
	showActionRequired = !profile.isComplete,
	saveLabel = "Save profile",
	mobileSlot,
	footerNote,
	disabled = false,
}: RetireeProfileFormProps) => {
	const initial = useMemo<RetireeProfileInput>(
		() => ({
			alternateMobile: profile.alternateMobile ?? "",
			residentialAddress: profile.residentialAddress ?? "",
			alternateEmail: profile.alternateEmail ?? "",
			spouseMobile: profile.spouseMobile ?? "",
			spouseEmail: profile.spouseEmail ?? "",
				dateOfBirth: profile.dateOfBirth ?? "",
				spouseCovered: profile.spouseCovered === true,
				spouseName: profile.spouseName ?? "",
		}),
		[profile],
	);
	const [values, setValues] = useState<RetireeProfileInput>(initial ?? EMPTY);
	const [errors, setErrors] = useState<ProfileErrors>({});
	const [formError, setFormError] = useState<string | null>(null);
	const [isSaving, setIsSaving] = useState(false);
	const [savedAt, setSavedAt] = useState<string | null>(null);

	useEffect(() => {
		setValues(initial);
	}, [initial]);

	const change = (field: keyof RetireeProfileInput, value: string) => {
		setValues((current) => ({ ...current, [field]: value }));
		setErrors((current) => {
			if (!current[field]) return current;
			const next = { ...current };
			delete next[field];
			return next;
		});
	};

	const todayIso = new Date().toISOString().slice(0, 10);

	const changeSpouseCovered = (checked: boolean) => {
		setValues((current) => ({ ...current, spouseCovered: checked }));
	};

	const save = async () => {
		const result = retireeProfileSchema({
			mobile: profile.mobile,
			email: profile.email,
			grade: profile.grade,
		}).safeParse(values);
		if (!result.success) {
			setErrors(toProfileErrors(result.error));
			setFormError("Please fix the highlighted fields.");
			return;
		}
		setErrors({});
		setFormError(null);
		setIsSaving(true);
		try {
			await onSave(result.data);
			setSavedAt(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
		} catch (error) {
			const fieldErrors = serverFieldErrors(error);
			setErrors(fieldErrors);
			setFormError(getApiErrorMessage(error, "Unable to save your profile. Please try again."));
		} finally {
			setIsSaving(false);
		}
	};

	const busy = disabled || isSaving;

	return (
		<Card
			title={
				<span className="inline-flex items-center gap-2 text-base font-semibold text-iron-dark">
					<UserRound size={18} aria-hidden="true" />
					{title}
				</span>
			}
			footer={
				<div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
					<span className="text-xs text-muted" role="status">
						{savedAt ? `Saved at ${savedAt}.` : "All fields marked * are required."}
					</span>
					<Button
						type="button"
						text={isSaving ? "Saving…" : saveLabel}
						Icon={Save}
						size="sm"
						appearance="standard"
						variant="brand"
						disabled={busy}
						onClick={() => void save()}
					/>
				</div>
			}
		>
			<form
				className="flex flex-col gap-4 px-4.5 pb-2"
				noValidate
				onSubmit={(event) => {
					event.preventDefault();
					void save();
				}}
			>
				{showActionRequired ? (
					<Alert
						type="banner"
						variant="warning"
						title="Action required: complete your profile"
						description={
							profile.missing.length
								? `Still needed: ${profile.missing.join(", ")}.`
								: "Please confirm your contact details."
						}
					/>
				) : null}
				{profile.prefilledFromEarlierYear ? (
					<Alert
						type="banner"
						variant="info"
						title="Filled in from last year"
						description="Check the details below and save them to confirm them for this year."
					/>
				) : null}
				{formError ? <Alert type="banner" variant="error" title={formError} /> : null}

				<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
					<FormInput mode="view" label="Employee Name" value={profile.employeeName ?? "--"} readOnly />
					<FormInput mode="view" label="Employee / Ticket Number" value={profile.ticketNumber ?? "--"} readOnly />
					<FormInput mode="view" label="Grade" value={profile.grade ?? "--"} readOnly helperText="From HR's records." />
					<FormInput
						mode="view"
						label="Email Address"
						value={profile.email ?? "--"}
						readOnly
						helperText="Fixed after enrolment. Contact HR to change it."
					/>
					{mobileSlot ?? (
						<FormInput
							mode="view"
							label="Mobile Number"
							value={profile.mobile ?? "--"}
							readOnly
							helperText="From HR's records. You can change it later in the guest portal."
						/>
					)}
					<FormInput
						label="Alternate Mobile Number"
						required
						inputMode="numeric"
						maxLength={14}
						value={values.alternateMobile}
						error={errors.alternateMobile}
						disabled={busy}
						onChange={(event) => change("alternateMobile", event.target.value)}
					/>
					<FormInput
						label="Alternate Email Address"
						required
						type="email"
						maxLength={254}
						value={values.alternateEmail}
						error={errors.alternateEmail}
						disabled={busy}
						onChange={(event) => change("alternateEmail", event.target.value)}
					/>
				</div>

				<TextareaInput
					label="Residential Address"
					required
					maxLength={300}
					value={values.residentialAddress}
					error={errors.residentialAddress}
					disabled={busy}
					onChange={(event) => change("residentialAddress", event.target.value)}
				/>

				{/* Date of birth and spouse cover: the retiree ticks spouse cover in the profile. */}
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
					<FormInput
						label="Date of Birth"
						type="date"
						required={isTmGrade(profile.grade)}
						max={todayIso}
						value={values.dateOfBirth}
						error={errors.dateOfBirth}
						disabled={busy}
						helperText={isTmGrade(profile.grade) ? "Required for TM grade retirees." : undefined}
						onChange={(event) => change("dateOfBirth", event.target.value)}
					/>
					<Checkbox
						name="spouseCovered"
						label="Spouse is covered (spouse premium paid)"
						checked={values.spouseCovered}
						disabled={busy}
						onChange={(checked) => changeSpouseCovered(checked)}
						helperText="Tick if your spouse is covered. Their name, mobile and email then become required."
					/>
				</div>

				{values.spouseCovered ? (
					<FormInput
						label="Spouse Name"
						required
						maxLength={120}
						value={values.spouseName ?? ""}
						error={errors.spouseName}
						disabled={busy}
						onChange={(event) => change("spouseName", event.target.value)}
					/>
				) : null}

				{values.spouseCovered ? (
					<div className="flex flex-col gap-3 rounded-md border border-slate-200 p-3">
						<p className="text-sm font-medium text-iron-dark">
							Spouse details
							<span className="ml-1 text-xs font-normal text-muted">
								required because your spouse is covered
							</span>
						</p>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<FormInput
								label="Spouse Mobile Number"
								required
								inputMode="numeric"
								maxLength={14}
								value={values.spouseMobile}
								error={errors.spouseMobile}
								disabled={busy}
								onChange={(event) => change("spouseMobile", event.target.value)}
							/>
							<FormInput
								label="Spouse Email Address"
								required
								type="email"
								maxLength={254}
								value={values.spouseEmail}
								error={errors.spouseEmail}
								disabled={busy}
								onChange={(event) => change("spouseEmail", event.target.value)}
							/>
						</div>
					</div>
				) : null}

				{footerNote ? (
					<p className="flex items-start gap-2 text-xs text-muted">
						<BellRing size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
						{footerNote}
					</p>
				) : null}
			</form>
		</Card>
	);
};

export default RetireeProfileForm;
