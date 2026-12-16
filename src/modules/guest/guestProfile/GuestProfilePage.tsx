import { Alert } from "../../../components/common/Alert";
import Button from "../../../components/common/Button";
import { PageHeader } from "../../../components/ui/PageHeader";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import { useToast } from "../../../context/Auth/AuthContext";
import RetireeProfileForm from "../../medicalReimbursment/components/RetireeProfileForm";
import {
	useGuestAccountQuery,
	useSaveGuestAccountMutation,
} from "../guestMedicalForms/useReimbursementClaimQueries";
import GuestMobileChangeField from "./GuestMobileChangeField";

/**
 * Guest portal → "My Profile" (Dec 2026 change set, item 6). Same look as the
 * staff User Profile page: page header + one card. Mandatory: alternate
 * mobile, residential address, alternate email, and the spouse's mobile and
 * email when the spouse is covered. Mobile can be changed (OTP to the new
 * number); email stays fixed.
 */
const GuestProfilePage = () => {
	const { showToast } = useToast();
	const accountQuery = useGuestAccountQuery();
	const saveMutation = useSaveGuestAccountMutation();
	const profile = accountQuery.data;

	const header = (
		<PageHeader
			headerText="My Profile"
			navigation={{
				variant: "breadcrumbs",
				ariaLabel: "My profile",
				breadcrumbs: [
					{ label: "Home", href: "/guest/home" },
					{ label: "My Profile" },
				],
				separator: "›",
			}}
		/>
	);

	if (accountQuery.isLoading) {
		return (
			<PageSectionLayout>
				{header}
				<p role="status" className="px-4 py-10 text-center text-sm text-fg-muted">
					Loading your profile…
				</p>
			</PageSectionLayout>
		);
	}

	if (accountQuery.isError || !profile) {
		return (
			<PageSectionLayout>
				{header}
				<div className="flex flex-col items-start gap-3">
					<Alert
						variant="error"
						title="Unable to load your profile"
						description={getApiErrorMessage(accountQuery.error, "Please try again.")}
					/>
					<Button type="button" text="Retry" size="sm" appearance="standard" variant="outline"
						onClick={() => void accountQuery.refetch()} />
				</div>
			</PageSectionLayout>
		);
	}

	return (
		<PageSectionLayout>
			{header}
			<RetireeProfileForm
				profile={profile}
				title="Profile details"
				mobileSlot={<GuestMobileChangeField mobile={profile.mobile} />}
				onSave={async (input) => {
					await saveMutation.mutateAsync(input);
					showToast({
						type: "success",
						title: "Profile saved",
						description: "Your contact details have been updated.",
					});
				}}
				footerNote="Your email address is fixed after enrolment because your login and claim emails go to it. Contact HR if it must change."
			/>
		</PageSectionLayout>
	);
};

export default GuestProfilePage;
