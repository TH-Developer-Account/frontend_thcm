// modules/medicalReimbursment/pages/EscalationTeamPage.tsx
// Medical Claims → Escalation team (Medical Claim administrators only).
// Members get the SLA escalation emails, see all claims, send reminders and
// can decide a claim in place of the Approver (never the TCS stage).

import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Plus, Search, Trash2, UserPlus, X } from "lucide-react";

import { Alert } from "../../../components/common/Alert";
import Button from "../../../components/common/Button";
import Card from "../../../components/common/Card";
import FormInput from "../../../components/forms/FormInput";
import { PageHeader } from "../../../components/ui/PageHeader";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import { useAuth, useToast } from "../../../context/Auth/AuthContext";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { getApiErrorMessage } from "../../../utils/apiError.helper";
import { formatDateTime } from "../utils/claimReview.constants";
import {
	useEscalationCandidatesQuery,
	useEscalationTeamQuery,
	useSaveEscalationTeamMutation,
} from "../hooks/useMedicalClaimMutations";
import type { EscalationMember } from "../types/medicalClaimListing.types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_MEMBERS = 20;

const sameList = (a: string[], b: string[]) =>
	a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");

const EscalationTeamPage = () => {
	const { isSuperAdmin, canManageApp, isLoading: authLoading } = useAuth();
	const isAdmin = Boolean(isSuperAdmin || canManageApp("MEDICAL_CLAIM"));
	const { showToast } = useToast();

	const teamQuery = useEscalationTeamQuery(isAdmin);
	const saveMutation = useSaveEscalationTeamMutation();
	const team = teamQuery.data;

	const [members, setMembers] = useState<EscalationMember[]>([]);
	const [extraEmails, setExtraEmails] = useState<string[]>([]);
	const [emailDraft, setEmailDraft] = useState("");
	const [emailError, setEmailError] = useState<string | undefined>();
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search.trim());

	// Load the saved team into the editable copy (again after every save).
	useEffect(() => {
		if (!team) return;
		setMembers(team.members);
		setExtraEmails(team.extraEmails);
	}, [team]);

	const candidatesQuery = useEscalationCandidatesQuery(debouncedSearch, isAdmin);
	const memberIds = useMemo(() => new Set(members.map((member) => member.id)), [members]);
	const candidates = (candidatesQuery.data ?? []).filter((user) => !memberIds.has(user.id));

	const isDirty = Boolean(
		team &&
			(!sameList(
				members.map((member) => member.id),
				team.members.map((member) => member.id),
			) ||
				!sameList(extraEmails, team.extraEmails)),
	);

	if (authLoading) return null;
	if (!isAdmin) return <Navigate to="/forbidden" replace />;

	const addMember = (user: EscalationMember) => {
		if (members.length >= MAX_MEMBERS) {
			showToast({ type: "warning", title: `At most ${MAX_MEMBERS} members` });
			return;
		}
		setMembers((current) => [...current, user]);
	};

	const addEmail = () => {
		const email = emailDraft.trim().toLowerCase();
		if (!email) return;
		if (!EMAIL_RE.test(email)) {
			setEmailError("Enter a valid email address");
			return;
		}
		if (extraEmails.includes(email)) {
			setEmailError("This email is already in the list");
			return;
		}
		setExtraEmails((current) => [...current, email]);
		setEmailDraft("");
		setEmailError(undefined);
	};

	const handleSave = async () => {
		try {
			await saveMutation.mutateAsync({
				userIds: members.map((member) => member.id),
				extraEmails,
			});
			showToast({
				type: "success",
				title: "Escalation team saved",
				description:
					members.length || extraEmails.length
						? "Escalation emails now go to this team."
						: "The team is empty: escalation emails fall back to the server setting.",
			});
		} catch (error) {
			showToast({
				type: "error",
				title: "Could not save the escalation team",
				description: getApiErrorMessage(error, "Please try again."),
			});
		}
	};

	const handleReset = () => {
		if (!team) return;
		setMembers(team.members);
		setExtraEmails(team.extraEmails);
		setEmailDraft("");
		setEmailError(undefined);
	};

	return (
		<PageSectionLayout>
			<PageHeader
				headerText="Escalation Team"
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "Breadcrumb",
					breadcrumbs: [
						{ label: "Medical Reimbursement", href: "/medi-claim/listing" },
						{ label: "Escalation Team" },
					],
					separator: "›",
				}}
				headerChildren={
					<div className="flex gap-2">
						<Button
							text="Discard changes"
							appearance="standard"
							variant="outline"
							disabled={!isDirty || saveMutation.isPending}
							onClick={handleReset}
						/>
						<Button
							text={saveMutation.isPending ? "Saving…" : "Save team"}
							appearance="standard"
							variant="brand"
							disabled={!isDirty || saveMutation.isPending}
							onClick={() => void handleSave()}
						/>
					</div>
				}
			/>

			<Alert
				type="banner"
				variant="info"
				title="What the escalation team does"
				description="Members get an email when a claim waits more than 3 working days at a stage. They can see all claims, send reminders, and approve, reject or send back a claim in place of the Approver. The TCS stage always stays with TCS."
			/>

			{teamQuery.isError ? (
				<Alert
					type="banner"
					variant="error"
					title="Unable to load the escalation team"
					description={getApiErrorMessage(teamQuery.error, "Please try again.")}
					primaryAction={{ label: "Retry", onClick: () => void teamQuery.refetch() }}
				/>
			) : null}

			{team && team.source === "env" && !isDirty ? (
				<Alert
					type="banner"
					variant="warning"
					title="No escalation team saved yet"
					description={
						team.envEmails.length
							? `Escalation emails currently go to the server setting: ${team.envEmails.join(", ")}. Add members below to manage it here.`
							: "Escalation emails currently go to the approvers only. Add members below."
					}
				/>
			) : null}

			{isDirty ? (
				<Alert
					type="banner"
					variant="warning"
					title="Unsaved changes"
					description="Save the team to apply your changes."
				/>
			) : null}

			<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<Card
					title={
						<span className="text-sm font-semibold text-iron-dark">
							Members ({members.length})
						</span>
					}
				>
					<div className="flex flex-col gap-2 px-4.5 pb-4">
						{teamQuery.isLoading ? (
							<p className="text-sm text-muted">Loading…</p>
						) : members.length === 0 ? (
							<p className="text-sm text-muted">No members yet. Add users from the right.</p>
						) : (
							<ul className="flex flex-col divide-y divide-slate-100">
								{members.map((member) => (
									<li key={member.id} className="flex items-center justify-between gap-3 py-2">
										<div className="min-w-0">
											<p className="truncate text-sm font-medium text-iron-dark">
												{member.name}
												{!member.isActive ? (
													<span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800">
														Inactive
													</span>
												) : null}
											</p>
											<p className="truncate text-xs text-muted">{member.email ?? "No email"}</p>
										</div>
										<button
											type="button"
											className="rounded p-1.5 text-red-600 hover:bg-red-50"
											aria-label={`Remove ${member.name}`}
											onClick={() =>
												setMembers((current) => current.filter((item) => item.id !== member.id))
											}
										>
											<Trash2 size={16} aria-hidden="true" />
										</button>
									</li>
								))}
							</ul>
						)}

						<div className="mt-3 border-t border-slate-100 pt-3">
							<p className="mb-2 text-sm font-medium text-iron-dark">Other emails</p>
							<p className="mb-2 text-xs text-muted">
								For people who don't use this app. They get the escalation email only.
							</p>
							<div className="flex items-start gap-2">
								<div className="flex-1">
									<FormInput
										label="Email address"
										type="email"
										value={emailDraft}
										error={emailError}
										placeholder="name@tatahitachi.co.in"
										onChange={(event) => {
											setEmailDraft(event.target.value);
											setEmailError(undefined);
										}}
										onKeyDown={(event) => {
											if (event.key === "Enter") {
												event.preventDefault();
												addEmail();
											}
										}}
									/>
								</div>
								<div className="pt-6">
									<Button
										text="Add"
										size="sm"
										appearance="standard"
										variant="outline"
										Icon={Plus}
										onClick={addEmail}
									/>
								</div>
							</div>
							{extraEmails.length ? (
								<div className="mt-2 flex flex-wrap gap-2">
									{extraEmails.map((email) => (
										<span
											key={email}
											className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-iron-dark"
										>
											{email}
											<button
												type="button"
												aria-label={`Remove ${email}`}
												className="rounded-full p-0.5 hover:bg-slate-200"
												onClick={() =>
													setExtraEmails((current) => current.filter((item) => item !== email))
												}
											>
												<X size={12} aria-hidden="true" />
											</button>
										</span>
									))}
								</div>
							) : null}
						</div>
					</div>
				</Card>

				<Card title={<span className="text-sm font-semibold text-iron-dark">Add members</span>}>
					<div className="flex flex-col gap-2 px-4.5 pb-4">
						<div className="relative">
							<Search
								size={16}
								aria-hidden="true"
								className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
							/>
							<input
								type="search"
								className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm"
								placeholder="Search by name or email"
								aria-label="Search users"
								value={search}
								onChange={(event) => setSearch(event.target.value.slice(0, 100))}
							/>
						</div>
						<p className="text-xs text-muted">
							Only users with access to the Medical Claim app are listed. Give someone a
							Medical Claim profile first if they are missing.
						</p>
						{candidatesQuery.isLoading ? (
							<p className="text-sm text-muted">Searching…</p>
						) : candidates.length === 0 ? (
							<p className="text-sm text-muted">No users found.</p>
						) : (
							<ul className="flex flex-col divide-y divide-slate-100">
								{candidates.map((user) => (
									<li key={user.id} className="flex items-center justify-between gap-3 py-2">
										<div className="min-w-0">
											<p className="truncate text-sm font-medium text-iron-dark">{user.name}</p>
											<p className="truncate text-xs text-muted">{user.email ?? "No email"}</p>
										</div>
										<Button
											text="Add"
											size="sm"
											appearance="standard"
											variant="outline"
											Icon={UserPlus}
											onClick={() => addMember(user)}
										/>
									</li>
								))}
							</ul>
						)}
					</div>
				</Card>
			</div>

			<Card
				accordion
				title={<span className="text-sm font-semibold text-iron-dark">Change history</span>}
			>
				<div className="px-4.5 pb-4">
					{team?.history?.length ? (
						<ul className="flex flex-col gap-2">
							{team.history.map((entry) => (
								<li key={entry.id} className="text-sm">
									<span className="font-medium text-iron-dark">{formatDateTime(entry.at)}</span>
									<span className="text-muted"> · {entry.by ?? "Unknown"}</span>
									<p className="text-iron">{entry.summary}</p>
								</li>
							))}
						</ul>
					) : (
						<p className="text-sm text-muted">No changes yet.</p>
					)}
				</div>
			</Card>
		</PageSectionLayout>
	);
};

export default EscalationTeamPage;
