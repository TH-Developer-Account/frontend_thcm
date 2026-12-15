// modules/audit/factoryAudit/pages/ScheduleFactoryAuditPage.tsx
//
// Admin schedules a new Factory Audit instance for a vendor: picks the
// vendor, which part categories this run covers, and the auditor(s) with
// their role. Submits POST /factory-audit/instances (confirmed — see
// useScheduleFactoryAudit / factory-instance.api.ts).
//
// The vendor list (useFactoryVendorOptions) is sourced from the confirmed
// Business Partner list (GET /business-partner) — see
// FactoryVendorOption's doc comment in ../types/factory-instance.types.ts
// for the one open question this leaves: Business Partner and the
// Supplier model FactoryAuditInstance.vendorId actually references are
// distinct, with no confirmed link between them. Not this screen's to fix.
//
// workspaceId and the auditor list are both confirmed:
//   - workspaceId: useAuth() exposes it as a direct top-level field
//     (context/Auth/AuthContext.ts, context/context.types.ts), the same
//     pattern already used elsewhere (e.g. WorkflowCreatePage.tsx's
//     `const { user, workspaceId, ... } = useAuth();`).
//   - Auditors: useFactoryAuditorOptions is a live search over the
//     confirmed GET /users endpoint (same one Assign Users uses), not a
//     preloaded static list — see this file's auditorSearch state below.
//
// Header uses PageHeader's headerText/navigation (breadcrumbs) props,
// matching Dealer Audit's pages, instead of a hand-rolled eyebrow + h1.

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import Button from "../../../../components/common/Button";
import { CardSkeleton } from "../../../../components/ui/CardSkeleton";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import MultiSelectInput from "../../../../components/forms/MultiSelectInput";
import SelectInput, {
  type BaseOption,
} from "../../../../components/forms/SelectInput";
import { useAuth } from "../../../../context/Auth/useAuth";
import { FACTORY_AUDIT_ROUTES } from "../factory-audit.routes.ts";
import {
  useFactoryAuditorOptions,
  useFactoryVendorOptions,
  useScheduleFactoryAudit,
} from "../hooks/useScheduleFactoryAudit.ts";
import type {
  FactoryAuditAssignmentInput,
  FactoryAuditorRole,
  FactoryPartCategory,
} from "../types/factory-instance.types.ts";

const PAGE_TITLE = "Schedule audit";

const PART_CATEGORY_OPTIONS: BaseOption[] = [
  { value: "S", label: "S — Critical" },
  { value: "C", label: "C — Critical" },
  { value: "A", label: "A — Critical" },
  { value: "GENERAL", label: "General" },
];

const AUDITOR_ROLE_OPTIONS: BaseOption[] = [
  { value: "QUALITY", label: "Quality" },
  { value: "SCM", label: "SCM" },
  { value: "PE", label: "PE" },
];

interface AssignmentRow {
  rowId: string;
  auditorId: string;
  role: FactoryAuditorRole | "";
}

const createEmptyRow = (): AssignmentRow => ({
  rowId: crypto.randomUUID(),
  auditorId: "",
  role: "",
});

export default function ScheduleFactoryAuditPage() {
  const { workspaceId } = useAuth();

  const vendorOptionsQuery = useFactoryVendorOptions();
  // Shared across every auditor row: one search box's worth of state
  // driving one live GET /users query, same as Assign Users' pattern.
  const [auditorSearch, setAuditorSearch] = useState("");
  const auditorOptionsQuery = useFactoryAuditorOptions(auditorSearch);
  const { isScheduling, scheduleAudit } = useScheduleFactoryAudit();

  const [vendorId, setVendorId] = useState("");
  const [partCategories, setPartCategories] = useState<FactoryPartCategory[]>(
    [],
  );
  const [rows, setRows] = useState<AssignmentRow[]>([createEmptyRow()]);
  const [formError, setFormError] = useState<string | null>(null);

  const vendorOptions: BaseOption[] = (vendorOptionsQuery.data ?? []).map(
    (vendor) => ({
      value: vendor.id,
      label: `${vendor.name} (${vendor.code})`,
    }),
  );
  const auditorOptions: BaseOption[] = (auditorOptionsQuery.data ?? []).map(
    (auditor) => ({ value: auditor.id, label: auditor.name }),
  );

  const updateRow = (rowId: string, patch: Partial<AssignmentRow>) =>
    setRows((current) =>
      current.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row)),
    );

  const removeRow = (rowId: string) =>
    setRows((current) =>
      current.length > 1
        ? current.filter((row) => row.rowId !== rowId)
        : current,
    );

  const validate = (): FactoryAuditAssignmentInput[] | null => {
    if (!workspaceId) {
      setFormError(
        "Could not determine your workspace — this screen can't schedule an audit without it.",
      );
      return null;
    }
    if (!vendorId) {
      setFormError("Pick a vendor.");
      return null;
    }
    if (partCategories.length === 0) {
      setFormError("Pick at least one part category.");
      return null;
    }
    const complete = rows.filter((row) => row.auditorId && row.role);
    if (complete.length === 0) {
      setFormError("Assign at least one auditor.");
      return null;
    }
    const auditorIds = complete.map((row) => row.auditorId);
    const hasDuplicate = auditorIds.some(
      (id, index) => auditorIds.indexOf(id) !== index,
    );
    if (hasDuplicate) {
      setFormError("Each auditor can only be assigned once.");
      return null;
    }

    setFormError(null);
    return complete.map((row) => ({
      auditorId: row.auditorId,
      role: row.role as FactoryAuditorRole,
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const assignments = validate();
    if (!assignments || !workspaceId) return;

    const scheduled = await scheduleAudit({
      vendorId,
      workspaceId,
      targetPartCategories: partCategories,
      assignments,
    });
    if (scheduled) {
      setVendorId("");
      setPartCategories([]);
      setRows([createEmptyRow()]);
    }
  };

  return (
    <PageSectionLayout className="factory-audit-page">
      <PageHeader
        headerText={PAGE_TITLE}
        navigation={{
          variant: "breadcrumbs",
          ariaLabel: `${PAGE_TITLE} page location`,
          separator: "›",
          breadcrumbs: [
            { label: "Home Screen", href: "/" },
            { label: "Dashboard", href: FACTORY_AUDIT_ROUTES.dashboard },
            { label: PAGE_TITLE },
          ],
        }}
      />

      {vendorOptionsQuery.isLoading ? (
        <CardSkeleton />
      ) : (
        <form
          className="max-w-2xl space-y-5"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <SelectInput
            label="Vendor"
            required
            options={vendorOptions}
            value={
              vendorOptions.find((option) => option.value === vendorId) ?? null
            }
            onChange={(option) => setVendorId(option?.value ?? "")}
            placeholder="Select a vendor"
          />

          <MultiSelectInput
            label="Target part categories"
            required
            options={PART_CATEGORY_OPTIONS}
            value={PART_CATEGORY_OPTIONS.filter((option) =>
              partCategories.includes(option.value as FactoryPartCategory),
            )}
            onValueChange={({ value }) =>
              setPartCategories(
                value.map((option) => option.value as FactoryPartCategory),
              )
            }
            placeholder="Select the categories this run covers"
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-body-sm font-medium text-(--color-text-primary)">
                Auditor assignments
              </span>
              <Button
                type="button"
                text="Add auditor"
                appearance="ghost"
                variant="secondary"
                size="sm"
                Icon={Plus}
                onClick={() =>
                  setRows((current) => [...current, createEmptyRow()])
                }
              />
            </div>

            {rows.map((row) => (
              <div
                key={row.rowId}
                className="flex items-start gap-2 rounded-lg border border-(--color-border-default) p-3"
              >
                <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                  <SelectInput
                    label="Auditor"
                    options={auditorOptions}
                    value={
                      auditorOptions.find(
                        (option) => option.value === row.auditorId,
                      ) ?? null
                    }
                    onChange={(option) =>
                      updateRow(row.rowId, { auditorId: option?.value ?? "" })
                    }
                    // Controlled search text, shared across every row —
                    // typing in any row's box re-queries GET /users and
                    // every row sees the same fresh options.
                    inputValue={auditorSearch}
                    onInputChange={(nextValue, meta) => {
                      if (meta.action === "input-change") {
                        setAuditorSearch(nextValue);
                      }
                    }}
                    isLoading={auditorOptionsQuery.isFetching}
                    placeholder="Search for an auditor"
                  />
                  <SelectInput
                    label="Role"
                    options={AUDITOR_ROLE_OPTIONS}
                    value={
                      AUDITOR_ROLE_OPTIONS.find(
                        (option) => option.value === row.role,
                      ) ?? null
                    }
                    onChange={(option) =>
                      updateRow(row.rowId, {
                        role: (option?.value as FactoryAuditorRole) ?? "",
                      })
                    }
                    placeholder="Select a role"
                  />
                </div>
                <Button
                  type="button"
                  appearance="icon"
                  variant="transparent"
                  size="sm"
                  Icon={Trash2}
                  aria-label="Remove this auditor"
                  disabled={rows.length === 1}
                  onClick={() => removeRow(row.rowId)}
                />
              </div>
            ))}
          </div>

          {formError ? (
            <p className="text-body-sm text-(--color-error)" role="alert">
              {formError}
            </p>
          ) : null}

          <Button
            type="submit"
            text={isScheduling ? "Scheduling…" : "Schedule audit"}
            variant="brand"
            disabled={isScheduling}
          />
        </form>
      )}
    </PageSectionLayout>
  );
}
