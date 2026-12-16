import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";

import { PageHeader } from "../../../components/ui/PageHeader";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import Button from "../../../components/common/Button";
import { getApiErrorMessage } from "../../../utils/apiError.helper";

import ReimbursementClaimListingTable from "./ReimbursementClaimListingTable";
import { useReimbursementClaimListing } from "./useReimbursementClaimListing";
import {
	useGuestAccountQuery,
	useGuestClaimProfileQuery,
} from "./useReimbursementClaimQueries";
import { Alert } from "../../../components/common/Alert";
import type {
	ReimbursementClaimListItem,
	ReimbursementListingView,
} from "./reimbursementClaim.types";

const VIEW_COPY: Record<ReimbursementListingView, { title: string; empty: string }> = {
	all: { title: "My Claims", empty: "You have not raised any claims yet." },
	pending: {
		title: "Pending Claims",
		empty: "No pending claims. Claims waiting on you, an approver or TCS show here.",
	},
	past: {
		title: "Past Claims",
		empty: "No past claims yet. Approved, rejected and closed claims show here.",
	},
};

type ReimbursementClaimListingPageProps = {
	view?: ReimbursementListingView;
};

const ReimbursementClaimListingPage = ({
	view = "all",
}: ReimbursementClaimListingPageProps) => {
	const navigate = useNavigate();
	const listing = useReimbursementClaimListing({ initialTab: "createdByMe", view });
	const copy = VIEW_COPY[view];
	// Warm the cache so the create form opens instantly.
	useGuestClaimProfileQuery();
	// "Action required" until the profile is complete.
	const account = useGuestAccountQuery().data;
	const profileIncomplete =
		Boolean(account) && account?.profileRequired !== false && !account?.isComplete;

	const handleViewRow = useCallback(
		(row: ReimbursementClaimListItem) =>
			navigate(`/guest/medi-claim/${row.id}`),
		[navigate],
	);

	return (
		<PageSectionLayout>
			<PageHeader
				headerText={copy.title}
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Breadcrumb",
					breadcrumbs: [{ label: "Home", href: "/guest/home" }, { label: copy.title }],
					separator: "›",
				}}
				headerChildren={
					<Button
						text="Create New Claim"
						appearance="standard"
						variant="brand"
						Icon={Plus}
						// Opens the claim form directly, prefilled from the retiree's
						// earlier claims (settled + on-hold amounts).
						onClick={() => navigate("/guest/medi-claim/create")}
					/>
				}
			/>

			{profileIncomplete ? (
				<Alert
					type="banner"
					variant="warning"
					title="Action required: complete your profile"
					description={`Please add ${
						account?.missing?.length
							? account.missing.join(", ").toLowerCase()
							: "your contact details"
					} before starting a new claim.`}
					primaryAction={{
						label: "Complete my profile",
						onClick: () => navigate("/guest/profile"),
					}}
				/>
			) : null}

			<ReimbursementClaimListingTable
				selectedFilter={listing.tab}
				onFilterChange={listing.handleTabChange}
				search={listing.search}
				onSearchChange={listing.handleSearchChange}
				rows={listing.rows}
				isLoading={listing.isLoading}
				isFetching={listing.isFetching}
				isError={listing.isError}
				errorMessage={getApiErrorMessage(
					listing.error,
					"Unable to load your claims.",
				)}
				onRetry={() => void listing.refetch()}
				pageIndex={listing.pageIndex}
				pageSize={listing.pageSize}
				pageCount={listing.pageCount}
				onPageChange={listing.setPageIndex}
				onPageSizeChange={listing.handlePageSizeChange}
				onViewRow={handleViewRow}
				emptyMessage={copy.empty}
			/>
		</PageSectionLayout>
	);
};

export default ReimbursementClaimListingPage;
