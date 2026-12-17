// modules/guest/guestReports/GuestReportsPage.tsx
// Guest "Reports": this year's balance + a year-by-year summary of the
// retiree's own claims, with an Excel download. Built from the guest claim
// list (the API returns all of a guest's claims), so no extra endpoint.

import { useMemo } from "react";
import { Download } from "lucide-react";
import * as XLSX from "xlsx";

import { Alert } from "../../../components/common/Alert";
import Button from "../../../components/common/Button";
import Card from "../../../components/common/Card";
import SimpleViewTable from "../../../components/ui/tables/SimpleViewTable";
import { PageHeader } from "../../../components/ui/PageHeader";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import { useToast } from "../../../context/Auth/AuthContext";
import { formatCurrency, formatDate } from "../../../utils/format";
import { getApiErrorMessage } from "../../../utils/apiError.helper";

import {
	useGuestClaimProfileQuery,
	useReimbursementClaimListQuery,
} from "../guestMedicalForms/useReimbursementClaimQueries";
import {
	GUEST_PAST_STATUSES,
	GUEST_PENDING_STATUSES,
	type ReimbursementClaimListItem,
} from "../guestMedicalForms/reimbursementClaim.types";

/** Financial year (Apr–Mar) a date falls in, e.g. "FY 2026-27". */
const financialYearOf = (iso: string): { key: number; label: string } => {
	const date = new Date(iso);
	const start = date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
	return { key: start, label: `FY ${start}-${String(start + 1).slice(-2)}` };
};

type YearRow = {
	id: string;
	label: string;
	claims: number;
	pending: number;
	decided: number;
	claimed: number;
	approved: number;
	rejectedBills: number;
};

const summariseByYear = (claims: ReimbursementClaimListItem[]): YearRow[] => {
	const byYear = new Map<number, YearRow>();
	for (const claim of claims) {
		// The year a claim counts in is fixed at its first submission.
		const fy = financialYearOf(claim.submittedAt ?? claim.createdAt);
		const row =
			byYear.get(fy.key) ??
			{
				id: String(fy.key),
				label: fy.label,
				claims: 0,
				pending: 0,
				decided: 0,
				claimed: 0,
				approved: 0,
				rejectedBills: 0,
			};
		row.claims += 1;
		if (GUEST_PENDING_STATUSES.includes(claim.status)) row.pending += 1;
		if (GUEST_PAST_STATUSES.includes(claim.status)) row.decided += 1;
		row.claimed += claim.totalClaimAmount;
		if (claim.isApproved) row.approved += claim.totalApprovedAmount;
		row.rejectedBills += claim.rejectedBillCount ?? 0;
		byYear.set(fy.key, row);
	}
	return [...byYear.entries()].sort(([a], [b]) => b - a).map(([, row]) => row);
};

const inr = (value: number) => formatCurrency(value);

const GuestReportsPage = () => {
	const { showToast } = useToast();
	const list = useReimbursementClaimListQuery({
		tab: "createdByMe",
		view: "all",
		pageIndex: 0,
		pageSize: 1000,
	});
	const profile = useGuestClaimProfileQuery().data;
	const claims = useMemo(() => list.data?.items ?? [], [list.data]);
	const years = useMemo(() => summariseByYear(claims), [claims]);
	const live = profile?.liveEligibility ?? null;
	const unlimited = Boolean(profile?.unlimited || live?.unlimited);

	const handleDownload = () => {
		if (claims.length === 0) {
			showToast({ type: "info", title: "Nothing to download yet" });
			return;
		}
		const workbook = XLSX.utils.book_new();
		XLSX.utils.book_append_sheet(
			workbook,
			XLSX.utils.json_to_sheet(
				years.map((row) => ({
					"Financial Year": row.label,
					Claims: row.claims,
					Pending: row.pending,
					Decided: row.decided,
					"Claimed (₹)": row.claimed,
					"Approved (₹)": row.approved,
					"Bills Rejected": row.rejectedBills,
				})),
			),
			"Summary",
		);
		XLSX.utils.book_append_sheet(
			workbook,
			XLSX.utils.json_to_sheet(
				claims.map((claim) => ({
					"Claim Number": claim.claimNumber,
					"Financial Year": financialYearOf(claim.submittedAt ?? claim.createdAt).label,
					Status: claim.statusLabel ?? claim.status,
					"Started On": formatDate(claim.createdAt),
					"Submitted On": claim.submittedAt ? formatDate(claim.submittedAt) : "",
					"Claimed (₹)": claim.totalClaimAmount,
					"Approved (₹)": claim.isApproved ? claim.totalApprovedAmount : "",
					"Bills Approved": claim.approvedBillsLabel,
					"Bills Rejected": claim.rejectedBillCount ?? 0,
				})),
			),
			"Claims",
		);
		XLSX.writeFile(workbook, `my-medical-claims-${new Date().toISOString().slice(0, 10)}.xlsx`);
		showToast({ type: "success", title: "Report downloaded" });
	};

	return (
		<PageSectionLayout>
			<PageHeader
				headerText="Reports"
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Breadcrumb",
					breadcrumbs: [{ label: "Home", href: "/guest/home" }, { label: "Reports" }],
					separator: "›",
				}}
				headerChildren={
					<Button
						text="Download (Excel)"
						appearance="standard"
						variant="outline"
						Icon={Download}
						disabled={list.isLoading}
						onClick={handleDownload}
					/>
				}
			/>

			{list.isError ? (
				<Alert
					type="banner"
					variant="error"
					title="Unable to load your claims"
					description={getApiErrorMessage(list.error, "Please try again.")}
					primaryAction={{ label: "Retry", onClick: () => void list.refetch() }}
				/>
			) : null}

			{/* MD grade: no balance at all, only the claims below. */}
			{unlimited ? null : (
			<Card title={<span className="text-sm font-semibold text-iron-dark">This year</span>}>
				<div className="grid grid-cols-1 gap-3 px-4.5 pb-4 sm:grid-cols-2 lg:grid-cols-4">
					{live ? (
						[
							["Annual limit", live.annualCap],
							["Already settled", live.alreadySettled],
							["On hold in pending claims", live.inProgressAmount],
							["Available now", live.availableAmount],
						].map(([label, value]) => (
							<div key={label as string} className="rounded-md border border-slate-200 p-3">
								<p className="text-xs text-muted">{label}</p>
								<p className="text-lg font-semibold text-iron-dark">{inr(value as number)}</p>
							</div>
						))
					) : (
						<p className="text-sm text-muted sm:col-span-2 lg:col-span-4">
							Your balance shows here once HR has set up your enrolment for this year.
						</p>
					)}
				</div>
			</Card>
			)}

			<Card title={<span className="text-sm font-semibold text-iron-dark">Year by year</span>}>
				{list.isLoading ? (
					<p className="px-4.5 pb-4 text-sm text-muted">Loading…</p>
				) : years.length === 0 ? (
					<p className="px-4.5 pb-4 text-sm text-muted">No claims yet.</p>
				) : (
					<SimpleViewTable<YearRow>
						data={years}
						getRowId={(row) => row.id}
						ariaLabel="Claims by financial year"
						columns={[
							{ key: "label", header: "Financial year", render: (row) => row.label },
							{ key: "claims", header: "Claims", render: (row) => row.claims },
							{ key: "pending", header: "Pending", render: (row) => row.pending },
							{ key: "claimed", header: "Claimed", render: (row) => inr(row.claimed) },
							{ key: "approved", header: "Approved", render: (row) => inr(row.approved) },
							{ key: "rejectedBills", header: "Bills rejected", render: (row) => row.rejectedBills },
						]}
					/>
				)}
			</Card>
		</PageSectionLayout>
	);
};

export default GuestReportsPage;
