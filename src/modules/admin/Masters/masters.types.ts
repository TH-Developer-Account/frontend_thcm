// Types for the Masters hub + split view. Data comes from the existing
// GET /master-data feed (via useMasterData); saves go to POST /master-data/manage.

export type MasterKey =
  | "branch"
  | "vertical"
  | "eventName"
  | "budgetMaster"
  | "division"
  | "designation"
  | "costCenter"
  | "zone"
  | "gradeEligibility";

/** One option as returned by GET /master-data (extra keys vary per master). */
export type FeedOption = {
  value: string | number;
  label: string;
  code?: string | null;
  description?: string | null;
  budgetAmount?: number | string | null;
  annualCap?: number | string | null;
  // Vertical only: which Division it belongs to.
  divisionId?: string | null;
  // Budget Master only — which of zoneId/verticalId is populated, per
  // BudgetMaster.budgetType on the backend (schema.prisma); only one of the
  // two is ever set, matching the backend's own ZONAL/VERTICAL split.
  budgetType?: string | null;
  zoneId?: string | null;
  verticalId?: string | null;
  // Budget Master only — SAP's annual pull plus MAP's own derived running
  // totals (see MasterRow.budgetComparison and this master's detailFields
  // in masters.config.ts). sapTotalAmount/sapAvailableAmount can be null
  // (SAP hasn't been pulled for the fiscal year yet); the rest default to
  // 0 server-side (see masterData.controller.ts's getMasterData).
  sapTotalAmount?: number | string | null;
  sapCommittedAmount?: number | string | null;
  sapAllocatedAmount?: number | string | null;
  sapAvailableAmount?: number | string | null;
  mapCommittedAmount?: number | string | null;
  mapAllocatedAmount?: number | string | null;
  mapAvailableAmount?: number | string | null;
  [key: string]: unknown;
};

/**
 * Budget Master only — the read-only SAP-vs-MAP comparison, shown as
 * disabled fields in the detail form (masters.config.ts's budgetMaster
 * def sets detailFields; every other master leaves MasterRow.
 * budgetComparison undefined). Numbers only, already coerced from the
 * feed's number | string — see masters.config.ts's toRow.
 */
export type BudgetComparison = {
  sapTotalAmount: number | null;
  sapCommittedAmount: number | null;
  sapAllocatedAmount: number | null;
  sapAvailableAmount: number | null;
  mapCommittedAmount: number;
  mapAllocatedAmount: number;
  mapAvailableAmount: number | null;
};

/** One row as the Masters screen shows it, identical for every master. */
export type MasterRow = {
  id: string;
  name: string;
  code: string | null;
  fiscal_year: string | null;
  id_desc: string | null;
  value: number | null;
  // Vertical only: the Division it's scoped under, plus its resolved
  // display name (looked up against the divisions feed at toRow time, so
  // the list/detail views never need the full feed themselves).
  division_id: string | null;
  division_name: string | null;
  // Budget Master only — which budget type this row is, and the zone/
  // vertical it's scoped to (exactly one of zone_id/vertical_id is ever
  // set, matching budget_type — see masters.config.ts's budgetMaster def).
  // Optional (not defaulted to null by every other master's toRow), same
  // convention as budgetComparison below.
  budget_type?: string | null;
  zone_id?: string | null;
  vertical_id?: string | null;
  // Budget Master only — see BudgetComparison above.
  budgetComparison?: BudgetComparison;
};

/** Values the form edits. Strings so inputs stay controlled. */
export type MasterFormValues = {
  name: string;
  code: string;
  fiscal_year: string;
  id_desc: string;
  value: string;
  division_id: string;
  // Budget Master only.
  budget_type: string;
  zone_id: string;
  vertical_id: string;
};

/** Body for POST /master-data/manage. */
export type SaveMasterPayload = {
  type: MasterKey;
  action: "create" | "update";
  data: {
    id?: string;
    name?: string;
    code?: string;
    fiscal_year?: string;
    id_desc?: string;
    value?: number;
    grade?: string;
    annualCap?: number;
    // Vertical only.
    divisionId?: string;
    // Budget Master only — exactly one of zoneId/verticalId is ever sent,
    // matching whichever budgetType was chosen.
    budgetType?: string;
    zoneId?: string;
    verticalId?: string;
  };
};
