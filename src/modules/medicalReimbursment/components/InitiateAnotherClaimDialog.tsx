import { Modal } from "../../../components/common/Modal";
import Button from "../../../components/common/Button";

import type { EnrollmentRow } from "../types/medicalEnrollment.types";

type Props = {
	row: EnrollmentRow | null;
	busy: boolean;
	onCancel: () => void;
	onConfirm: () => void;
};

/** Shown when the retiree already has an open claim. */
export default function InitiateAnotherClaimDialog({
	row,
	busy,
	onCancel,
	onConfirm,
}: Props) {
	return (
		<Modal
			open={Boolean(row)}
			onClose={() => !busy && onCancel()}
			size="sm"
			title="Start another claim?"
			dialogRole="alertdialog"
			closeOnOverlayClick={false}
			footer_actions={
				<div className="flex items-center justify-end gap-2">
					<Button
						type="button"
						text="No, keep it as is"
						size="sm"
						appearance="standard"
						variant="outline"
						disabled={busy}
						onClick={onCancel}
					/>
					<Button
						type="button"
						text={busy ? "Sending..." : "Yes, start another"}
						size="sm"
						appearance="standard"
						variant="brand"
						disabled={busy}
						onClick={onConfirm}
					/>
				</div>
			}
		>
			<p className="text-sm leading-6 text-iron">
				{row?.employeeName} already has a claim that is not finished. A second claim gets its own link. The amount of the first claim stays on hold in their limit until it is decided.
			</p>
		</Modal>
	);
}
