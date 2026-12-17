// modules/audit/dealerAudit/pages/DealerUsersPage.tsx
//
// Read-only listing of dealer users. One row per dealership and office type,
// with its zone. Click a dealership to open its users. TanStack table with 10
// rows per page. Search runs in the browser over the full list.

import type { ColumnDef } from "@tanstack/react-table";
import { ChevronDown, ChevronRight, Mail, Phone, Users } from "lucide-react";
import { useMemo, useState } from "react";

import { Alert } from "../../../../components/common/Alert";
import { Badge } from "../../../../components/common/Badge";
import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { SearchInput } from "../../../../components/forms/SearchInput";
import { PageHeader } from "../../../../components/ui/PageHeader";
import DataTable from "../../../../components/ui/tables/DataTable/DataTable";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { dealerAuditContent } from "../content/dealer-audit.content.ts";
import { formatCycleMessage } from "../content/dealer-cycle.content.ts";
import { useDealerUsers } from "../hooks/useDealerAudits";
import type { DealerUserGroup } from "../types/dealer-audit.types.ts";
import "../styles/dealer-users.css";

const text = dealerAuditContent.ui.dealerUsers;
const PAGE_SIZE = 10;

type DealerUser = DealerUserGroup["users"][number];

/**
 * Names of the contact fields a user is missing. Used only to flag the row;
 * a missing field never hides the user or blocks anything.
 */
export function missingUserFields(user: DealerUser): string[] {
	const missing: string[] = [];
	if (!(user.name ?? "").trim()) missing.push(text.fields.name);
	if (!(user.email ?? "").trim()) missing.push(text.fields.email);
	if (!(user.phone ?? "").trim()) missing.push(text.fields.phone);
	return missing;
}

const rowKey = (row: DealerUserGroup): string =>
	`${row.businessPartnerId}|${row.officeType ?? ""}`;

const officeTypeLabel = (value: string | null): string =>
	value ? (text.officeTypes[value as keyof typeof text.officeTypes] ?? value) : "—";

const contains = (value: string | null | undefined, query: string): boolean =>
	(value ?? "").toLowerCase().includes(query);

/**
 * A row whose own fields match keeps all its users. Otherwise only the users that
 * match are kept, and rows with no match are dropped.
 */
export function filterDealerUserGroups(
	groups: readonly DealerUserGroup[],
	search: string,
): DealerUserGroup[] {
	const query = search.trim().toLowerCase();
	if (!query) return [...groups];
	return groups.flatMap((group) => {
		const rowMatches = [
			group.dealerName,
			group.dealerCode,
			group.zone,
			officeTypeLabel(group.officeType),
		].some((value) => contains(value, query));
		if (rowMatches) return [group];
		const users = group.users.filter((user) =>
			[user.name, user.email, user.phone].some((value) => contains(value, query)),
		);
		return users.length > 0 ? [{ ...group, users }] : [];
	});
}

export default function DealerUsersPage() {
	const query = useDealerUsers();
	const [search, setSearch] = useState("");
	const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

	const groups = useMemo(
		() => filterDealerUserGroups(query.data ?? [], search),
		[query.data, search],
	);
	const userCount = groups.reduce((total, group) => total + group.users.length, 0);
	const allOpen = groups.length > 0 && groups.every((group) => expanded.has(rowKey(group)));

	const toggle = (key: string) =>
		setExpanded((current) => {
			const next = new Set(current);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});

	const setAll = (open: boolean) =>
		setExpanded(open ? new Set(groups.map(rowKey)) : new Set());

	const columns = useMemo<ColumnDef<DealerUserGroup>[]>(
		() => [
			{
				id: "dealer",
				header: text.columns.dealer,
				cell: ({ row }) => {
					const key = rowKey(row.original);
					const isOpen = expanded.has(key);
					return (
						<button
							type="button"
							className="dealer-users-trigger"
							aria-expanded={isOpen}
							onClick={() => toggle(key)}
						>
							{isOpen ? (
								<ChevronDown size={16} aria-hidden="true" />
							) : (
								<ChevronRight size={16} aria-hidden="true" />
							)}
							<span className="min-w-0">
								<span className="block truncate font-semibold">
									{row.original.dealerName}
								</span>
								<span className="block truncate text-xs text-fg-muted">
									{row.original.dealerCode ?? "—"}
								</span>
							</span>
						</button>
					);
				},
			},
			{
				id: "zone",
				header: text.columns.zone,
				cell: ({ row }) => (
					<Badge text={row.original.zone ?? "—"} variant="outline" />
				),
			},
			{
				id: "officeType",
				header: text.columns.officeType,
				cell: ({ row }) => (
					<Badge text={officeTypeLabel(row.original.officeType)} variant="outline" />
				),
			},
			{
				id: "users",
				header: text.columns.users,
				enableSorting: false,
				cell: ({ row }) => {
					const key = rowKey(row.original);
					const isOpen = expanded.has(key);
					return (
						<div className="dealer-users-cell">
							<button
								type="button"
								className="dealer-users-link"
								aria-expanded={isOpen}
								onClick={() => toggle(key)}
							>
								<Users size={14} aria-hidden="true" />
								<span>
									{formatCycleMessage(text.usersCount, {
										count: row.original.users.length,
									})}
								</span>
								<span className="dealer-users-link-action">
									{isOpen ? text.hideUsers : text.showUsers}
								</span>
							</button>
							{isOpen ? (
								<ul className="dealer-users-panel">
									{row.original.users.length === 0 ? (
										<li className="dealer-users-empty">{text.noUsers}</li>
									) : (
										row.original.users.map((user) => (
											<li key={user.id} className="dealer-users-person">
												<span className="dealer-users-name"><span className="font-medium">{user.name || "—"}</span>{missingUserFields(user).length > 0 ? (<Badge text={text.missing.replace("{fields}", missingUserFields(user).join(", "))} variant="warning" />) : null}</span>
												<span className="dealer-users-meta">
													<Mail size={12} aria-hidden="true" />
													{user.email ?? "—"}
												</span>
												<span className="dealer-users-meta">
													<Phone size={12} aria-hidden="true" />
													{user.phone ?? "—"}
												</span>
											</li>
										))
									)}
								</ul>
							) : null}
						</div>
					);
				},
			},
		],
		// `toggle` only uses the stable state setter, so `expanded` is the real dependency.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[expanded],
	);

	return (
		<PageSectionLayout className="audit-page">
			<PageHeader headerText={text.title} subtitleText={text.subtitle} />

			{query.isError ? (
				<Alert
					variant="error"
					title={getAuditActionErrorMessage(query.error, text.errorTitle)}
				/>
			) : null}

			<Card
				title={formatCycleMessage(text.summary, {
					rows: groups.length,
					users: userCount,
				})}
				actions={
					<div className="dealer-users-actions">
						<Button
							type="button"
							text={allOpen ? text.collapseAll : text.expandAll}
							appearance="standard"
							variant="outline"
							disabled={groups.length === 0}
							onClick={() => setAll(!allOpen)}
						/>
						<SearchInput
							value={search}
							onChange={setSearch}
							placeholder={text.searchPlaceholder}
							containerClassName="dealer-users-search"
						/>
					</div>
				}
			>
				<DataTable<DealerUserGroup>
					data={groups}
					columns={columns}
					loading={query.isLoading}
					enablePagination
					pageSize={PAGE_SIZE}
					getRowId={rowKey}
					emptyTitle={text.emptyTitle}
					ariaLabel={text.title}
					minWidth="md"
				/>
			</Card>
		</PageSectionLayout>
	);
}
