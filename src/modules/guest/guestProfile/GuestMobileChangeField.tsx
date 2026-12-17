import { useState } from "react";
import { KeyRound, PencilLine, Send } from "lucide-react";

import Button from "../../../components/common/Button";
import FormInput from "../../../components/forms/FormInput";
import { useToast } from "../../../context/Auth/AuthContext";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import { newMobileSchema } from "../../medicalReimbursment/utils/retireeProfile.schema";
import {
	useChangeGuestMobileMutation,
	useSendGuestMobileOtpMutation,
} from "../guestMedicalForms/useReimbursementClaimQueries";

type Step = "view" | "enter" | "verify";

/**
 * Mobile number in "My Profile". Changeable after guest credentials exist
 * (Dec 2026 decision): an OTP goes to the NEW number and the change applies
 * once it is verified. The email stays fixed.
 */
export const GuestMobileChangeField = ({ mobile }: { mobile: string | null }) => {
	const { showToast } = useToast();
	const sendOtp = useSendGuestMobileOtpMutation();
	const changeMobile = useChangeGuestMobileMutation();

	const [step, setStep] = useState<Step>("view");
	const [newMobile, setNewMobile] = useState("");
	const [otp, setOtp] = useState("");
	const [error, setError] = useState<string | undefined>();

	const requestOtp = async () => {
		const parsed = newMobileSchema.safeParse(newMobile);
		if (!parsed.success) {
			setError(parsed.error.issues[0]?.message);
			return;
		}
		if (parsed.data === mobile) {
			setError("This is already your mobile number.");
			return;
		}
		setError(undefined);
		try {
			await sendOtp.mutateAsync(parsed.data);
			setNewMobile(parsed.data);
			setStep("verify");
			showToast({ type: "success", title: "OTP sent", description: `Enter the OTP sent to ${parsed.data}.` });
		} catch (err) {
			setError(getApiErrorMessage(err, "Couldn't send the OTP. Please try again."));
		}
	};

	const verify = async () => {
		if (!/^\d{4,8}$/.test(otp.trim())) {
			setError("Enter the OTP sent to the new number.");
			return;
		}
		setError(undefined);
		try {
			await changeMobile.mutateAsync({ mobile: newMobile, otp: otp.trim() });
			showToast({
				type: "success",
				title: "Mobile number updated",
				description: "Use the new number the next time you log in with OTP.",
			});
			setStep("view");
			setNewMobile("");
			setOtp("");
		} catch (err) {
			setError(getApiErrorMessage(err, "Couldn't verify the OTP. Please try again."));
		}
	};

	if (step === "view") {
		return (
			<div className="flex items-end gap-2">
				<div className="min-w-0 flex-1">
					<FormInput mode="view" label="Mobile Number" value={mobile ?? "--"} readOnly />
				</div>
				<Button
					type="button"
					text="Change"
					Icon={PencilLine}
					size="sm"
					appearance="standard"
					variant="outline"
					onClick={() => setStep("enter")}
				/>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-2 rounded-md border border-slate-200 p-3">
			{step === "enter" ? (
				<>
					<FormInput
						label="New Mobile Number"
						required
						inputMode="numeric"
						maxLength={14}
						value={newMobile}
						error={error}
						disabled={sendOtp.isPending}
						helperText="We'll send an OTP to the new number to confirm it."
						onChange={(event) => setNewMobile(event.target.value)}
					/>
					<div className="flex gap-2">
						<Button type="button" text="Cancel" size="sm" appearance="standard" variant="outline"
							onClick={() => { setStep("view"); setError(undefined); }} />
						<Button type="button" text={sendOtp.isPending ? "Sending…" : "Send OTP"} Icon={Send}
							size="sm" appearance="standard" variant="brand" disabled={sendOtp.isPending}
							onClick={() => void requestOtp()} />
					</div>
				</>
			) : (
				<>
					<FormInput
						label={`OTP sent to ${newMobile}`}
						required
						inputMode="numeric"
						maxLength={8}
						value={otp}
						error={error}
						disabled={changeMobile.isPending}
						onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
					/>
					<div className="flex flex-wrap gap-2">
						<Button type="button" text="Back" size="sm" appearance="standard" variant="outline"
							disabled={changeMobile.isPending} onClick={() => { setStep("enter"); setOtp(""); setError(undefined); }} />
						<Button type="button" text="Resend OTP" size="sm" appearance="standard" variant="outline"
							disabled={sendOtp.isPending || changeMobile.isPending} onClick={() => void requestOtp()} />
						<Button type="button" text={changeMobile.isPending ? "Verifying…" : "Verify and update"} Icon={KeyRound}
							size="sm" appearance="standard" variant="brand" disabled={changeMobile.isPending}
							onClick={() => void verify()} />
					</div>
				</>
			)}
		</div>
	);
};

export default GuestMobileChangeField;
