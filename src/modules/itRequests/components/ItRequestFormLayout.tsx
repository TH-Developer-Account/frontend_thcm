// Page frame shared by the IT request forms: header with form code,
// error summary, applicant details, IT policy note, the form's own sections,
// and the Cancel / Submit footer.
import type { ReactNode } from "react";
import { Send } from "lucide-react";
import {
	FormProvider,
	useFormState,
	type FieldValues,
} from "react-hook-form";

import Button from "../../../components/common/Button";
import Card from "../../../components/common/Card";
import FormValidationSummary from "../../../components/forms/FormValidationSummary";
import { PageHeader } from "../../../components/ui/PageHeader";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import type { ItRequestFormController } from "../hooks/useItRequestForm";
import { IT_REQUEST_BASE_PATH } from "../utils/itRequest.constants";
import ApplicantSection from "./ApplicantSection";
import ItPolicyNote from "./ItPolicyNote";
import "../itRequests.css";

type ItRequestFormLayoutProps<TValues extends FieldValues> = {
	title: string;
	subtitle: string;
	formCode: string;
	breadcrumbLabel: string;
	summaryFields: ReadonlyArray<{ name: string; label: string }>;
	controller: ItRequestFormController<TValues>;
	children: ReactNode;
};

const ItRequestFormLayout = <TValues extends FieldValues>({
	title,
	subtitle,
	formCode,
	breadcrumbLabel,
	summaryFields,
	controller,
	children,
}: ItRequestFormLayoutProps<TValues>) => {
	const { form, applicant, submit, cancel, isSubmitting } = controller;
	const { errors, submitCount } = useFormState({ control: form.control });

	return (
		<PageSectionLayout className="it-requests">
			<PageHeader
				headerText={title}
				subtitleText={subtitle}
				status={<span className="it-request-tile-code">{formCode}</span>}
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: `${title} location`,
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "IT Requests", href: IT_REQUEST_BASE_PATH },
						{ label: breadcrumbLabel },
					],
					separator: "›",
				}}
			/>

			<FormProvider {...form}>
				<form noValidate onSubmit={(event) => {
					event.preventDefault();
					void submit();
				}}>
					<Card
						padding="spacious"
						footer={
							<div className="bottom-buttons-bar-between">
								<Button
									type="button"
									text="Cancel"
									size="sm"
									appearance="standard"
									variant="outline"
									disabled={isSubmitting}
									onClick={cancel}
								/>
								<Button
									type="submit"
									text="Submit request"
									Icon={Send}
									size="sm"
									appearance="standard"
									variant="brand"
									loading={isSubmitting}
								/>
							</div>
						}
					>
						<div className="it-request-form">
							<FormValidationSummary
								errors={errors}
								fields={summaryFields}
								title="Please fix these before submitting"
								focusKey={submitCount}
							/>

							<ApplicantSection
								departmentOptions={applicant.departmentOptions}
								departmentsLoading={applicant.departmentsLoading}
								lookup={applicant.lookup}
								onLookup={applicant.onLookup}
								onToggleOnBehalf={applicant.onToggleOnBehalf}
							/>

							<ItPolicyNote />

							{children}
						</div>
					</Card>
				</form>
			</FormProvider>
		</PageSectionLayout>
	);
};

export default ItRequestFormLayout;
