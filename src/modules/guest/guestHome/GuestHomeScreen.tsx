// modules/guest/guestHome/GuestHomeScreen.tsx
// Guest landing page: the same look as the staff home screen (hero + cards),
// with one card per guest page. Cards open pages that have the guest sidebar.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
	ArrowRight,
	BarChart3,
	ClipboardList,
	FilePlus2,
	Hourglass,
	History,
	UserRound,
} from "lucide-react";

import { Alert } from "../../../components/common/Alert";
import { useGuestAuth } from "../../../context/Auth/useGuestAuth";
import { formatDateTime } from "../../../utils/format";
import homeHero from "../../../assets/home-hero.webp";

import {
	useGuestAccountQuery,
	useGuestClaimProfileQuery,
	useReimbursementClaimListQuery,
} from "../guestMedicalForms/useReimbursementClaimQueries";
import { matchesGuestView } from "../guestMedicalForms/reimbursementClaim.types";
import { guestDisplayName } from "../guestDisplayName";

type GuestHomeCard = {
	id: string;
	title: string;
	description: string;
	path: string;
	icon: LucideIcon;
	cta: string;
	/** Small pill, e.g. "2 pending". */
	badge?: string | null;
	highlight?: boolean;
};

const GuestHomeScreen = () => {
	const navigate = useNavigate();
	const { guest } = useGuestAuth();
	const account = useGuestAccountQuery().data;
	const name = guestDisplayName(guest) || account?.employeeName?.trim() || "";

	const list = useReimbursementClaimListQuery({
		tab: "createdByMe",
		view: "all",
		pageIndex: 0,
		pageSize: 1000,
	});
	// Warm the cache so the claim form opens instantly.
	const claimProfile = useGuestClaimProfileQuery().data;
	const profileIncomplete =
		Boolean(account) && account?.profileRequired !== false && !account?.isComplete;

	const counts = useMemo(() => {
		const items = list.data?.items ?? [];
		return {
			all: items.length,
			pending: items.filter((item) => matchesGuestView(item.status, "pending")).length,
			past: items.filter((item) => matchesGuestView(item.status, "past")).length,
			actionNeeded: items.filter((item) =>
				["AWAITING_EX_EMPLOYEE", "CLARIFICATION_REQUESTED"].includes(item.status),
			).length,
		};
	}, [list.data]);

	const cards: GuestHomeCard[] = [
		{
			id: "new-claim",
			title: "Medical Form",
			description: "Start a new medical reimbursement claim with your bills.",
			path: profileIncomplete ? "/guest/profile" : "/guest/medi-claim/create",
			icon: FilePlus2,
			cta: profileIncomplete ? "Complete profile first" : "Start a claim",
			badge: claimProfile && claimProfile.canCreate === false ? "Not available" : null,
			highlight: true,
		},
		{
			id: "my-claims",
			title: "My Claims",
			description: "Every claim you have raised, with its status and amounts.",
			path: "/guest/medi-claim/listing",
			icon: ClipboardList,
			cta: "View claims",
			badge: counts.all ? `${counts.all} total` : null,
		},
		{
			id: "pending",
			title: "Pending Claims",
			description: "Claims waiting on you, an approver or TCS.",
			path: "/guest/medi-claim/pending",
			icon: Hourglass,
			cta: "View pending",
			badge: counts.actionNeeded
				? `${counts.actionNeeded} need your action`
				: counts.pending
					? `${counts.pending} pending`
					: null,
		},
		{
			id: "past",
			title: "Past Claims",
			description: "Approved, rejected and closed claims.",
			path: "/guest/medi-claim/past",
			icon: History,
			cta: "View past claims",
			badge: counts.past ? `${counts.past}` : null,
		},
		{
			id: "reports",
			title: "Reports",
			description: "This year's balance and a year-by-year summary you can download.",
			path: "/guest/reports",
			icon: BarChart3,
			cta: "Open reports",
		},
		{
			id: "profile",
			title: "User Profile",
			description: "Your contact numbers, address and spouse details.",
			path: "/guest/profile",
			icon: UserRound,
			cta: "Open profile",
			badge: profileIncomplete ? "Action required" : null,
		},
	];

	return (
		<div className="home-screen">
			<div className="home-subheader">
				<div className="home-subheader-content">
					<p className="home-meta">{formatDateTime(new Date())}</p>
				</div>
			</div>

			<section className="home-hero" aria-labelledby="guest-home-title">
				<div className="home-hero-inner">
					<div className="home-hero-copy">
						<p className="home-eyebrow">Medical Reimbursement</p>
						<h1 id="guest-home-title" className="home-hero-title">
							Welcome
							{name ? (
								<>
									, <span className="home-hero-name">{name}</span>
								</>
							) : null}
						</h1>
						<p className="home-hero-description">
							Raise medical reimbursement claims, track their approval and keep your
							details up to date.
						</p>
					</div>
				</div>
				<div className="home-hero-media" aria-hidden="true">
					<img src={homeHero} alt="" />
				</div>
			</section>

			<div className="home-main">
				{profileIncomplete ? (
					<div className="mb-4">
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
					</div>
				) : counts.actionNeeded ? (
					<div className="mb-4">
						<Alert
							type="banner"
							variant="info"
							title={`${counts.actionNeeded} claim${counts.actionNeeded === 1 ? " needs" : "s need"} your action`}
							description="Finish and submit it, or answer the approver's clarification."
							primaryAction={{
								label: "View pending claims",
								onClick: () => navigate("/guest/medi-claim/pending"),
							}}
						/>
					</div>
				) : null}

				<section className="home-module-section" aria-label="Medical reimbursement">
					<ul className="home-module-grid">
						{cards.map((card) => {
							const Icon = card.icon;
							return (
								<li key={card.id}>
									<article
										className={[
											"home-module-card",
											card.highlight ? "home-module-card-active" : "",
										]
											.filter(Boolean)
											.join(" ")}
									>
										<span aria-hidden="true" className="home-module-icon">
											<Icon strokeWidth={1.8} aria-hidden="true" />
										</span>
										<div className="home-module-heading">
											<h2 className="home-module-title">{card.title}</h2>
											{card.badge ? (
												<span className="home-module-badge">{card.badge}</span>
											) : null}
										</div>
										<p className="home-module-description">{card.description}</p>
										{/* The button's ::after covers the card, so the whole card is clickable. */}
										<button
											type="button"
											className="home-module-cta"
											onClick={() => navigate(card.path)}
										>
											{card.cta}
											<span className="sr-only">: {card.title}</span>
											<ArrowRight aria-hidden="true" />
										</button>
										<span aria-hidden="true" className="home-module-decor">
											<Icon aria-hidden="true" />
										</span>
									</article>
								</li>
							);
						})}
					</ul>
				</section>
			</div>
		</div>
	);
};

export default GuestHomeScreen;
