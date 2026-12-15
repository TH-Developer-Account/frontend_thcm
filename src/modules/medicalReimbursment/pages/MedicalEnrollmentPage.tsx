import { useCallback, useState } from "react";
import { Send, UserPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";

import PageSectionLayout from "../../../layout/PageSectionLayout";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Alert } from "../../../components/common/Alert";
import Button from "../../../components/common/Button";
import SelectInput from "../../../components/forms/SelectInput";
import type { Option } from "../../../components/forms/input.types";
import { useAuth, useToast } from "../../../context/Auth/AuthContext";
import { getApiErrorMessage } from "../../../utils/apiError.helper";

import EnrollmentListingTable from "../components/EnrollmentListingTable";
import EnrollmentContactDialog from "../components/EnrollmentContactDialog";
import EnrollmentFormDialog from "../components/EnrollmentFormDialog";
import YearEndBanner from "../components/YearEndBanner";
import InitiateAllDialog from "../components/InitiateAllDialog";
import InitiateAnotherClaimDialog from "../components/InitiateAnotherClaimDialog";
import { useResendMedicalClaimLinkMutation } from "../hooks/useMedicalClaimMutations";
import {
	financialYearLabel,
	financialYearOptions,
	useInitiateEnrollment,
	useMedicalEnrollmentListing,
} from "../hooks/useMedicalEnrollment";
import type { EnrollmentRow } from "../types/medicalEnrollment.types";

/**
 * The yearly retiree list. Retirees are added on the "Add retirees" page
 * (HR and administrators); claims are started from here, one at a time or
 * all at once.
 */
export default function MedicalEnrollmentPage() {
	const listing = useMedicalEnrollmentListing();
	const initiate = useInitiateEnrollment();
	const navigate = useNavigate();
	const { showToast } = useToast();
	const resendLink = useResendMedicalClaimLinkMutation();
	const { isSuperAdmin, canManageApp } = useAuth();
	const isAdmin = isSuperAdmin || canManageApp("MEDICAL_CLAIM");

	const [initiateAllOpen, setInitiateAllOpen] = useState(false);
	const [editing, setEditing] = useState<EnrollmentRow | null>(null);
	const [changingContact, setChangingContact] = useState<EnrollmentRow | null>(
		null,
	);

	const { financialYear, currentFinancialYear, isCurrentYear, yearEnd } =
		listing;

	const yearOptions: Option[] =
		currentFinancialYear === null
			? []
			: financialYearOptions(currentFinancialYear).map(({ value, label }) => ({
					value: String(value),
					label,
				}));

	const openEdit = useCallback((row: EnrollmentRow) => setEditing(row), []);

	const viewClaim = useCallback(
		(row: EnrollmentRow) => {
			const claim = row.latestClaim;
			if (!claim) return;
			navigate(
				claim.status === "AWAITING_EX_EMPLOYEE"
					? `/medi-claim/initiation/${claim.id}/view`
					: `/medi-claim/${claim.id}/view`,
			);
		},
		[navigate],
	);

	const resend = useCallback(
		(row: EnrollmentRow) => {
			const claim = row.latestClaim;
			if (!claim) return;
			resendLink.mutate(claim.id, {
				onSuccess: () =>
					showToast({
						type: "success",
						title: "Link sent again",
						description: `A new claim link was emailed to ${row.employeeName}.`,
					}),
				onError: (error) =>
					showToast({
						type: "error",
						title: "Could not send the link",
						description: getApiErrorMessage(error, "Please try again."),
					}),
			});
		},
		[resendLink, showToast],
	);

	const { handleTabChange } = listing;

	return (
		<PageSectionLayout>
			<PageHeader
				headerText="Retiree Enrollment"
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Retiree enrollment location",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "Medical Reimbursement", href: "/medi-claim/listing" },
						{ label: "Retiree Enrollment" },
					],
					separator: "›",
				}}
			/>

			{!isCurrentYear && financialYear !== null ? (
				<div className="mb-3">
					<Alert
						type="banner"
						variant="info"
						title={`You are viewing FY ${financialYearLabel(financialYear)}`}
						description="Only the current year's list can be used to start claims. Other years can still be uploaded and edited."
					/>
				</div>
			) : null}

			{isCurrentYear ? (
				<YearEndBanner yearEnd={yearEnd} className="mb-3" />
			) : null}

			<EnrollmentListingTable
				tab={listing.tab}
				onTabChange={listing.handleTabChange}
				counts={listing.counts}
				search={listing.search}
				onSearchChange={listing.handleSearchChange}
				rows={listing.rows}
				isLoading={listing.isLoading}
				isFetching={listing.isFetching}
				isError={listing.isError}
				errorMessage={getApiErrorMessage(
					listing.error,
					"Unable to load the retiree list.",
				)}
				onRetry={() => void listing.refetch()}
				pageIndex={listing.pageIndex}
				pageSize={listing.pageSize}
				pageCount={listing.pageCount}
				onPageChange={listing.setPageIndex}
				onPageSizeChange={listing.handlePageSizeChange}
				canInitiate={isCurrentYear}
				initiatingId={initiate.initiatingId}
				onInitiate={(row) => initiate.initiate(row)}
				onEdit={openEdit}
				onView={viewClaim}
				onResend={resend}
				onChangeContact={isAdmin ? setChangingContact : undefined}
				yearLabel={
					financialYear
						? `FY ${financialYearLabel(financialYear)}`
						: "this year"
				}
				toolbar={
					<>
						<div className="w-48">
							<SelectInput<Option>
								inputId="enrollment-financial-year"
								// label="Financial year"
								options={yearOptions}
								value={
									yearOptions.find((o) => o.value === String(financialYear)) ??
									null
								}
								onChange={(option) =>
									option && listing.handleYearChange(Number(option.value))
								}
								isSearchable={false}
							/>
						</div>
						<Button
							type="button"
							text="Add retirees"
							Icon={UserPlus}
							iconPosition="left"
							iconSize={16}
							appearance="standard"
							variant="outline"
							size="sm"
							disabled={currentFinancialYear === null}
							onClick={() => navigate("/medi-claim/enrollment/add")}
						/>
						<Button
							type="button"
							text="Initiate all"
							Icon={Send}
							iconPosition="left"
							iconSize={16}
							appearance="standard"
							variant="brand"
							size="sm"
							disabled={!isCurrentYear || (listing.counts?.all ?? 0) === 0}
							title={
								isCurrentYear
									? undefined
									: "Claims can only be started from the current year's list"
							}
							onClick={() => setInitiateAllOpen(true)}
						/>
					</>
				}
			/>

			<EnrollmentFormDialog
				open={editing !== null}
				financialYear={financialYear}
				editing={editing}
				onClose={() => setEditing(null)}
			/>
			<EnrollmentContactDialog
				row={changingContact}
				onClose={() => setChangingContact(null)}
			/>
			<InitiateAllDialog
				open={initiateAllOpen}
				financialYear={financialYear}
				onClose={() => setInitiateAllOpen(false)}
				onShowNeedsFixing={() => {
					setInitiateAllOpen(false);
					handleTabChange("needs_fixing");
				}}
			/>
			<InitiateAnotherClaimDialog
				row={initiate.needsConfirm}
				busy={initiate.isInitiating}
				onCancel={initiate.dismissConfirm}
				onConfirm={initiate.confirmAdditional}
			/>
		</PageSectionLayout>
	);
}
