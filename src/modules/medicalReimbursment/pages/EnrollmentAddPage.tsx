import PageSectionLayout from "../../../layout/PageSectionLayout";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Alert } from "../../../components/common/Alert";

import EnrollmentImportCard from "../components/EnrollmentImportCard";
import EnrollmentNextSteps from "../components/EnrollmentNextSteps";
import { useMedicalEnrollmentListing } from "../hooks/useMedicalEnrollment";

/**
 * Add retirees to the CURRENT financial year's list, one at a time or from
 * the Excel file. The year is never chosen by hand: the server tells us which
 * one is current. Open to HR and administrators. Ticket number, name, grade,
 * email and mobile are required: a claim can't be started without them.
 */
export default function EnrollmentAddPage() {
	// Only used to learn the current financial year from the server.
	const { currentFinancialYear: financialYear } = useMedicalEnrollmentListing();

	return (
		<PageSectionLayout>
			<PageHeader
				headerText="Add retirees"
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Add retirees location",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "Medical Reimbursement", href: "/medi-claim/listing" },
						{ label: "Retiree Enrollment", href: "/medi-claim/enrollment" },
						{ label: "Add retirees" },
					],
					separator: "›",
				}}
			/>
			<div className="mb-3">
				<Alert
					type="banner"
					variant="info"
					title="Email and mobile are fixed after initiation"
					description="Check them before you start a claim. Until then you can edit anything from the list. After that only an administrator can correct the email or mobile, with a reason."
				/>
			</div>

			<div className="flex flex-col gap-4 lg:flex-row lg:items-start">
				<div className="min-w-0 flex-1">
					<EnrollmentImportCard financialYear={financialYear} />
				</div>
				<EnrollmentNextSteps
					financialYear={financialYear}
					className="w-full lg:w-80 lg:shrink-0 xl:w-88"
				/>
			</div>
		</PageSectionLayout>
	);
}
