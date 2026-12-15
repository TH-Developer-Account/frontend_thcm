import { useWatch } from "react-hook-form";
import { ArrowLeft, HeartPulse, RefreshCcw, Send, X } from "lucide-react";

import { Badge } from "../../../components/common/Badge";
import Button from "../../../components/common/Button";
import Card from "../../../components/common/Card";
import FormInput from "../../../components/forms/FormInput";
import FormHeader from "../../../components/ui/FormHeader";
import { useMedicalClaimInitiation } from "../hooks/useMedicalClaimInitiation";
import type {
	MedicalClaimInitiationFormMode,
	MedicalClaimInitiationValues,
} from "../types/medicalClaimInitiation.types";
import MedicalClaimInitiationNextSteps from "../components/MedicalClaimInitiationNextSteps";
import PhoneInput from "../../../components/forms/PhoneInput";
import {
	COUNTRY_CODES,
	DEFAULT_COUNTRY_CODE,
	joinMobile,
} from "../../../utils/phone";

/**
 * Long enough for a pasted "+91 99999 99999" (15 characters). The schema
 * strips the spaces and the +91 prefix, so a paste works instead of being
 * cut off at 10 characters.
 */
const MAX_MOBILE_INPUT_LENGTH = 10;

type MedicalClaimInitiationFormProps = {
	claimId?: string;
	mode?: MedicalClaimInitiationFormMode;
	initialValues?: Partial<MedicalClaimInitiationValues>;
	onCancel?: () => void;
	onBack?: () => void;
	onSuccess?: () => void | Promise<void>;
};

const MedicalClaimInitiationForm = ({
	claimId,
	mode,
	initialValues,
	onCancel,
	onBack,
	onSuccess,
}: MedicalClaimInitiationFormProps) => {
	const resolvedMode: MedicalClaimInitiationFormMode =
		mode ?? (claimId ? "view" : "create");
	const isViewMode = resolvedMode === "view";
	const fieldMode = isViewMode ? "view" : "edit";

	const {
		register,
		control,
		errors,
		isDirty,
		isSubmitting,
		isResendingLink,
		isDetailLoading,
		handleReset,
		handleSubmit,
		onValid,
		onInvalid,
		handleResendLink,
	} = useMedicalClaimInitiation({
		claimId,
		initialValues,
		shouldFetchDetails: isViewMode,
		onSubmitSuccess: onSuccess,
	});
	// View mode never renders a real <input> (FormInput short-circuits to a
	// read-only field before touching name/onChange/ref), so those fields need
	// their current value read explicitly rather than via register().
	const values = useWatch({ control });

	const canResendLink =
		isViewMode && values.status === "AWAITING_EX_EMPLOYEE" && Boolean(claimId);

	const isBusy = isSubmitting;

	const handleCancel = () => (onCancel ? onCancel() : onBack?.());

	// View mode shows the full number ("+91 9845012345"); edit mode shows only
	// the national digits next to the attached country code.
	const mobileDisplayValue = isViewMode
		? values.mobile
			? joinMobile(values.countryCode ?? DEFAULT_COUNTRY_CODE, values.mobile)
			: ""
		: values.mobile;

	const submitSingle = () => void handleSubmit(onValid, onInvalid)();

	return (
		<div className="flex flex-col gap-4 lg:flex-row lg:items-start">
			<div className="min-w-0 flex-1">
				<Card
					title={
						<FormHeader
							title={
								isViewMode
									? "Medical Claim Initiation Details"
									: "Initiate Medical Claim"
							}
							Icon={HeartPulse}
						/>
					}
					footer={
						<div className="bottom-buttons-bar-between">
							<Button
								type="button"
								text={isViewMode ? "Back to Listing" : "Cancel"}
								Icon={isViewMode ? ArrowLeft : X}
								iconPosition="left"
								size="sm"
								appearance="standard"
								variant="outline"
								disabled={isBusy}
								onClick={isViewMode ? onBack : handleCancel}
							/>

							<div className="bottom-buttons-bar-between">
								{!isViewMode ? (
									<>
										<Button
											type="button"
											text="Reset"
											Icon={RefreshCcw}
											iconPosition="left"
											size="sm"
											appearance="standard"
											variant="outline"
											disabled={isBusy || !isDirty}
											onClick={handleReset}
										/>
											<Button
											key="single-submit"
											type="button"
											text={
												isSubmitting
													? "Submitting..."
													: "Initiate & Send Link"
											}
											Icon={Send}
											iconPosition="left"
											size="sm"
											appearance="standard"
											variant="brand"
											disabled={isBusy}
											onClick={submitSingle}
										/>
									</>
								) : null}

								{canResendLink ? (
									<Button
										type="button"
										text="Re-Send Link"
										Icon={Send}
										iconPosition="left"
										size="sm"
										appearance="standard"
										variant="brand"
										disabled={isResendingLink || isDetailLoading}
										onClick={() => void handleResendLink()}
									/>
								) : null}
							</div>
						</div>
					}
				>
					<form
						className="medical-claim-initiation-form"
						noValidate
						onSubmit={(event) => {
							event.preventDefault();
							if (!isViewMode) submitSingle();
						}}
					>
						<div className="flex items-center justify-between gap-3">
							{values.status ? <Badge status={values.status} /> : null}
						</div>

						{values.referenceNumber ? (
							<p className="mb-3 text-sm text-muted">
								Reference:{" "}
								<span className="font-medium text-iron-dark">
									{values.referenceNumber}
								</span>
							</p>
						) : null}

						<div
							id="initiation-panel-single"
							className={
								isViewMode
									? "grid grid-cols-1 gap-3 px-2.5 md:grid-cols-3 xl:grid-cols-4"
									: "grid grid-cols-1 gap-3 px-2.5 sm:grid-cols-2"
							}
						>
							<FormInput
								label="Employee Name"
								mode={fieldMode}
								value={values.employeeName}
								required={!isViewMode}
								readOnly={isViewMode}
								disabled={isDetailLoading}
								success={
									!isViewMode &&
									!errors.employeeName &&
									Boolean(values.employeeName)
								}
								error={isViewMode ? undefined : errors.employeeName?.message}
								helperText={
									isViewMode ? undefined : "Full name of the employee."
								}
								autoComplete="name"
								{...register("employeeName")}
							/>
							<FormInput
								label="Ticket Number"
								mode={fieldMode}
								value={values.ticketNumber}
								required={!isViewMode}
								readOnly={isViewMode}
								disabled={isDetailLoading}
								success={
									!isViewMode &&
									!errors.ticketNumber &&
									Boolean(values.ticketNumber)
								}
								error={isViewMode ? undefined : errors.ticketNumber?.message}
								placeholder={isViewMode ? undefined : "e.g. RE10214"}
								helperText={
									isViewMode
										? undefined
										: "The employee's ticket number, for example RE10214."
								}
								{...register("ticketNumber")}
							/>
							<FormInput
								label="Employee Email"
								type="email"
								mode={fieldMode}
								value={values.email}
								required={!isViewMode}
								readOnly={isViewMode}
								disabled={isDetailLoading}
								success={
									!isViewMode && !errors.email && Boolean(values.email)
								}
								error={isViewMode ? undefined : errors.email?.message}
								helperText={
									isViewMode
										? undefined
										: "The secure claim link is sent to this address."
								}
								autoComplete="email"
								{...register("email")}
							/>
							<PhoneInput
								label="Employee Phone Number"
								mode={fieldMode}
								value={values.mobile}
								readOnlyValue={mobileDisplayValue}
								countryCodes={COUNTRY_CODES}
								countryCodeValue={values.countryCode}
								countryCodeProps={register("countryCode")}
								countryCodeDisabled={isSubmitting}
								required={!isViewMode}
								readOnly={isViewMode}
								disabled={isDetailLoading}
								success={
									!isViewMode && !errors.mobile && Boolean(values.mobile)
								}
								error={isViewMode ? undefined : errors.mobile?.message}
								helperText={
									isViewMode
										? undefined
										: "Select the country code and enter the mobile number."
								}
								maxLength={MAX_MOBILE_INPUT_LENGTH}
								autoComplete="tel-national"
								{...register("mobile")}
							/>
						</div>

					</form>
				</Card>
			</div>
			{!isViewMode ? (
				<MedicalClaimInitiationNextSteps className="w-full lg:w-80 lg:shrink-0 xl:w-88" />
			) : null}
		</div>
	);
};

export default MedicalClaimInitiationForm;
