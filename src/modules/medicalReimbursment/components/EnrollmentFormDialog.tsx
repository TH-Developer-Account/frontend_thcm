import { useEffect, useState } from "react";

import Button from "../../../components/common/Button";
import { Modal } from "../../../components/common/Modal";

import EnrollmentFields from "./EnrollmentFields";
import {
	EMPTY_ENROLLMENT_FORM,
	financialYearLabel,
	toEnrollmentFormValues,
	useEnrollmentSave,
	validateEnrollmentForm,
} from "../hooks/useMedicalEnrollment";
import type {
	EnrollmentFormErrors,
	EnrollmentFormValues,
	EnrollmentRow,
} from "../types/medicalEnrollment.types";

type Props = {
	open: boolean;
	financialYear: number | null;
	/** The retiree being edited. */
	editing: EnrollmentRow | null;
	onClose: () => void;
};

/**
 * Edit one retiree. Adding is done on the "Add retirees" page. Before a claim
 * is started everything is editable; after that email and mobile are locked.
 */
export default function EnrollmentFormDialog({
	open,
	financialYear,
	editing,
	onClose,
}: Props) {
	const [values, setValues] = useState<EnrollmentFormValues>(EMPTY_ENROLLMENT_FORM);
	const [errors, setErrors] = useState<EnrollmentFormErrors>({});

	useEffect(() => {
		if (!open) return;
		setValues(editing ? toEnrollmentFormValues(editing) : EMPTY_ENROLLMENT_FORM);
		setErrors({});
	}, [editing, open]);

	const { save, isSaving } = useEnrollmentSave({
		financialYear,
		editing,
		onSaved: onClose,
	});

	const onChange: React.ComponentProps<typeof EnrollmentFields>["onChange"] = (
		field,
		value,
	) => {
		setValues((current) => ({ ...current, [field]: value }));
		setErrors((current) => {
			if (!current[field]) return current;
			const next = { ...current };
			delete next[field];
			return next;
		});
	};

	const submit = async () => {
		const found = validateEnrollmentForm(values, "edit");
		setErrors(found);
		if (Object.keys(found).length > 0) return;
		try {
			await save(values);
		} catch {
			/* toasted by the hook */
		}
	};

	return (
		<Modal
			open={open}
			onClose={() => !isSaving && onClose()}
			size="lg"
			title="Edit retiree"
			description={
				financialYear ? `FY ${financialYearLabel(financialYear)} list` : undefined
			}
			closeOnOverlayClick={false}
			footer_actions={
				<div className="flex items-center justify-end gap-2">
					<Button
						type="button"
						text="Cancel"
						size="sm"
						appearance="standard"
						variant="outline"
						disabled={isSaving}
						onClick={onClose}
					/>
					<Button
						type="button"
						text={isSaving ? "Saving..." : "Save changes"}
						size="sm"
						appearance="standard"
						variant="brand"
						disabled={isSaving}
						onClick={() => void submit()}
					/>
				</div>
			}
		>
			<form
				noValidate
				onSubmit={(event) => {
					event.preventDefault();
					void submit();
				}}
			>
				<EnrollmentFields
					values={values}
					errors={errors}
					onChange={onChange}
					ticketLocked
					contactLocked={(editing?.claimCount ?? 0) > 0}
					disabled={isSaving}
					className="grid grid-cols-1 gap-3 sm:grid-cols-2"
				/>
			</form>
		</Modal>
	);
}
