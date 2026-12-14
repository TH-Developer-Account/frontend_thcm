import { useEffect, useState } from "react";

import { Alert } from "../../../components/common/Alert";
import Button from "../../../components/common/Button";
import { Modal } from "../../../components/common/Modal";
import FormInput from "../../../components/forms/FormInput";
import TextareaInput from "../../../components/forms/TextareaInput";

import { useEnrollmentContactChange } from "../hooks/useMedicalEnrollment";
import type { EnrollmentRow } from "../types/medicalEnrollment.types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE = /^[6-9]\d{9}$/;

type Props = {
	row: EnrollmentRow | null;
	onClose: () => void;
};

/**
 * Administrators only. Email and mobile are fixed once a claim is started;
 * this is the exception for a genuine correction. The reason is recorded in
 * the claim's activity log, and the retiree's login and claims are updated.
 */
export default function EnrollmentContactDialog({ row, onClose }: Props) {
	const [email, setEmail] = useState("");
	const [mobile, setMobile] = useState("");
	const [reason, setReason] = useState("");
	const [errors, setErrors] = useState<Record<string, string>>({});

	useEffect(() => {
		if (!row) return;
		setEmail(row.email ?? "");
		setMobile(row.mobile ?? "");
		setReason("");
		setErrors({});
	}, [row]);

	const { change, isChanging } = useEnrollmentContactChange(onClose);

	const submit = () => {
		if (!row) return;
		const found: Record<string, string> = {};
		const nextEmail = email.trim().toLowerCase();
		const digits = mobile.replace(/\D/g, "").slice(-10);

		if (!EMAIL.test(nextEmail)) found.email = "Enter a valid email";
		if (!MOBILE.test(digits)) found.mobile = "10-digit mobile starting 6-9";
		if (reason.trim().length < 3) found.reason = "Give a reason";
		if (!found.email && !found.mobile && nextEmail === (row.email ?? "") && digits === (row.mobile ?? ""))
			found.reason = "Nothing has changed";
		setErrors(found);
		if (Object.keys(found).length > 0) return;

		change({ id: row.id, email: nextEmail, mobile: digits, reason: reason.trim() });
	};

	return (
		<Modal
			open={row !== null}
			onClose={() => !isChanging && onClose()}
			size="md"
			title="Change email / mobile"
			description={row ? `${row.employeeName} (${row.ticketNumber})` : undefined}
			closeOnOverlayClick={false}
			footer_actions={
				<div className="flex items-center justify-end gap-2">
					<Button
						type="button"
						text="Cancel"
						size="sm"
						appearance="standard"
						variant="outline"
						disabled={isChanging}
						onClick={onClose}
					/>
					<Button
						type="button"
						text={isChanging ? "Saving..." : "Change details"}
						size="sm"
						appearance="standard"
						variant="brand"
						disabled={isChanging}
						onClick={submit}
					/>
				</div>
			}
		>
			<div className="flex flex-col gap-3">
				<Alert
					type="banner"
					variant="warning"
					title="Exceptional change"
					description="The retiree signs in with this mobile and receives claim links on this email. Their login and every claim on this list are updated, and the change is recorded with your reason."
				/>
				<FormInput
					label="Email"
					name="contactEmail"
					type="email"
					value={email}
					onChange={(event) => setEmail(event.target.value)}
					error={errors.email}
					required
					disabled={isChanging}
				/>
				<FormInput
					label="Mobile"
					name="contactMobile"
					value={mobile}
					onChange={(event) => setMobile(event.target.value)}
					error={errors.mobile}
					required
					disabled={isChanging}
					maxLength={15}
				/>
				<TextareaInput
					label="Reason"
					name="contactReason"
					value={reason}
					onChange={(event) => setReason(event.target.value)}
					error={errors.reason}
					required
					disabled={isChanging}
					placeholder="e.g. Retiree changed number; old SIM closed"
					maxLength={300}
				/>
			</div>
		</Modal>
	);
}
