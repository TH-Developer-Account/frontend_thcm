import { useNavigate, useParams } from "react-router-dom";

import { Alert } from "../../../components/common/Alert";
import Button from "../../../components/common/Button";
import { PageHeader } from "../../../components/ui/PageHeader";
import PageSectionLayout from "../../../layout/PageSectionLayout";

import ReimbursementClaimForm from "../../medicalReimbursment/components/ReimbursementClaimForm";

import { useGuestMedicalClaimView } from "./useGuestMedicalClaimView";
import { MEDICLAIM_BACKEND } from "../../medicalReimbursment/utils/mediclaimBackend.config";
import { RejectedLinesBanner } from "../../medicalReimbursment/components/ClaimReviewBanners";

const GuestReimbursementPage = () => {
	const navigate = useNavigate();
	const { claimId: routeClaimId = "" } = useParams<{ claimId?: string }>();
	const claimId = routeClaimId === "create" ? "" : routeClaimId;

	const guestClaim = useGuestMedicalClaimView(claimId);
	const { isCreateMode } = guestClaim;

	const breadcrumbs = (
		<PageHeader
			headerText={
				isCreateMode
					? "New Medical Reimbursement Claim"
					: "Medical Reimbursement Form"
			}
			navigation={{
				variant: "breadcrumbs",
				ariaLabel: "Medical reimbursement form",
				breadcrumbs: [
					{
						label: "My Claims",
						href: "/guest/medi-claim/listing",
					},
					{
						label: isCreateMode ? "Create Claim" : "Medical Reimbursement Form",
					},
				],
				separator: "›",
			}}
		/>
	);

	if (guestClaim.isLoading) {
		return (
			<PageSectionLayout>
				<p
					role="status"
					className="px-4 py-10 text-center text-sm text-fg-muted"
				>
					Loading medical reimbursement claim…
				</p>
			</PageSectionLayout>
		);
	}

	if (guestClaim.isError || (!isCreateMode && !guestClaim.detail)) {
		return (
			<PageSectionLayout>
				{breadcrumbs}
				<div className="flex flex-col items-start gap-3">
					<Alert
						variant="error"
						title="Unable to load this claim"
						description={guestClaim.errorMessage}
					/>
					<Button
						type="button"
						text="Retry"
						size="sm"
						appearance="standard"
						variant="outline"
						onClick={() => void guestClaim.refetch()}
					/>
				</div>
			</PageSectionLayout>
		);
	}

	if (isCreateMode && !guestClaim.canCreate) {
		return (
			<PageSectionLayout>
				{breadcrumbs}
				<Alert
					variant={guestClaim.profileComplete ? "info" : "warning"}
					title={
						guestClaim.profileComplete
							? "You can't start a new claim right now"
							: "Action required: complete your profile"
					}
					primaryAction={
						guestClaim.profileComplete
							? undefined
							: {
									label: "Complete my profile",
									onClick: () => navigate("/guest/profile"),
								}
					}
					description={
						guestClaim.cannotCreateReason ??
						(MEDICLAIM_BACKEND.guestCreateClaim
							? "Your first medical claim is started by HR — you'll receive an email with a link to the claim form. After that you can raise new claims from here."
							: "New medical claims are started by HR — you'll receive an email with a link to the claim form. Please contact HR to raise a new claim.")
					}
				/>
			</PageSectionLayout>
		);
	}

	return (
		<PageSectionLayout>
			{breadcrumbs}

			<RejectedLinesBanner
				lines={guestClaim.rejectedLines}
				onStartNewClaim={() => navigate("/guest/medi-claim/create")}
			/>

			<ReimbursementClaimForm
				referenceNumber={guestClaim.referenceNumber}
				mode={guestClaim.canEdit ? "edit" : "view"}
				canEdit={guestClaim.canEdit}
				actorRole="creator"
				canApprove={false}
				canClarify={false}
				canReviewLineItems={false}
				hideReviewColumns={guestClaim.permissions.hideReviewColumns}
				gradeOptions={guestClaim.gradeOptions}
				onSubmit={guestClaim.canEdit ? guestClaim.submitClaim : undefined}
				submitSuccessMessage={
					isCreateMode
						? "Your new claim has been submitted for approval."
						: "Your claim has been resubmitted for approval."
				}
				initialValues={guestClaim.initialValues}
				spouseCovered={guestClaim.spouseCovered}
				eligibilityPendingAmount={guestClaim.holdProps.eligibilityPendingAmount}
				hospitalisationSummary={guestClaim.holdProps.hospitalisationSummary}
				subLimits={guestClaim.holdProps.subLimits}
				unlimited={guestClaim.unlimited}
				pastClaims={guestClaim.pastClaims}
				billDateWindow={guestClaim.billDateWindow}
				initialLineItems={guestClaim.initialLineItems}
				statusLabel={guestClaim.detail?.status}
				correctionReason={guestClaim.correctionReason}
				actionText={isCreateMode ? "Submit Claim" : "Resubmit Claim"}
				statusBanner={guestClaim.statusBanner ?? undefined}
				showAlertBanner
				onBack={() => navigate("/guest/medi-claim/listing")}
			/>
		</PageSectionLayout>
	);
};

export default GuestReimbursementPage;
