// One entry per master. The hub cards, list rows, form and save payload are
// all driven from this file, so adding a master (or a field) is a config change.
import type {
  BudgetComparison,
  FeedOption,
  MasterFormValues,
  MasterKey,
  MasterRow,
  SaveMasterPayload,
} from "./masters.types";

export type FieldName =
  | "name"
  | "code"
  | "fiscal_year"
  | "id_desc"
  | "value"
  | "division_id"
  | "budget_type"
  | "zone_id"
  | "vertical_id";

/** The live feed, keyed by feedKey (e.g. "divisions" -> FeedOption[]). */
export type Feed = Record<string, FeedOption[] | undefined>;

/** A fixed (non-feed) option for a "select" field — e.g. Budget Master's
 *  ZONAL/VERTICAL choice, which has no backing master of its own. Shared
 *  with MasterForm so both sides agree on the shape. */
export type StaticOption = { value: string; label: string };

export type FieldDef = {
  name: FieldName;
  label: string;
  /** Key the backend expects, when it differs from `name` (e.g. grade). */
  payloadKey?: keyof SaveMasterPayload["data"];
  required?: boolean;
  type?: "text" | "number" | "select";
  maxLength?: number;
  placeholder?: string;
  /** Span both columns of the form (long text). */
  wide?: boolean;
  /**
   * type: "select" only — which feed key (e.g. "divisions") supplies this
   * field's options. The live feed is threaded in from MastersPage via
   * MasterForm, since MASTER_DEFS itself is static and has no feed access.
   * Mutually exclusive with `options`; a field sets exactly one of the two.
   */
  optionsFeedKey?: string;
  /**
   * type: "select" only — a fixed option list, for a choice with no
   * backing master (e.g. Budget Master's ZONAL/VERTICAL). Mutually
   * exclusive with `optionsFeedKey`.
   */
  options?: StaticOption[];
  /**
   * Show this field only when true. Re-evaluated against the form's
   * current values on every render (e.g. Budget Master's zone_id field
   * only when budget_type === "ZONAL"). Omit for a field that's always
   * shown. A hidden field is skipped by buildPayloadData and validateForm
   * too, so it's never submitted and never blocks submission.
   */
  showIf?: (values: MasterFormValues) => boolean;
};

/**
 * A read-only line shown in the detail form, never submitted and never
 * part of `fields` — kept separate from FieldDef/FieldName so a display-only
 * concern (e.g. Budget Master's SAP-vs-MAP comparison) can't be confused
 * with an editable input or accidentally picked up by buildPayloadData.
 */
export type DetailFieldDef = {
  label: string;
  render: (row: MasterRow) => string;
  /**
   * 1-based row position in the comparison grid, shared ACROSS columns —
   * not array position. Needed because the columns don't have the same
   * set of rows (SAP has a Total row MAP doesn't), so without an explicit
   * shared row number, MAP's Committed/Allocated/Available would each
   * render one slot higher than SAP's matching row.
   */
  row: number;
};

/**
 * A labeled column of DetailFieldDefs — e.g. "SAP" and "MAP" as two
 * separate columns, rather than one flat list a 2-col grid happens to
 * wrap. Grouping by source reads better than interleaving the two.
 */
export type DetailFieldGroup = {
  heading: string;
  /** 1-based column position in the comparison grid. */
  column: number;
  fields: DetailFieldDef[];
};

export type ColumnDef = {
  key: string;
  label: string;
  align?: "right";
  /** Text shown in the cell. */
  render: (row: MasterRow) => string;
  /** Drop the column when no row has a value (e.g. data the feed does not send). */
  hideIfEmpty?: boolean;
};

export type MasterDef = {
  key: MasterKey;
  /** Key of this master's array in the GET /master-data response. */
  feedKey: string;
  /** Plural, used in titles and the hub. */
  label: string;
  /** Singular, used in "Add branch". */
  singular: string;
  /** Hub-card subtitle: which fields this master has. */
  fieldsSummary: string;
  fields: FieldDef[];
  /**
   * Read-only comparison fields shown below the editable ones, disabled,
   * grouped into labeled columns — only rendered when editing an existing
   * record (see MasterForm). Budget Master is the only master that sets
   * this today.
   */
  detailFieldGroups?: DetailFieldGroup[];
  /** Columns of the listing table: every field the feed provides. */
  columns: ColumnDef[];
  searchPlaceholder: string;
  /**
   * Feed option -> row shown on this screen. Takes the full live feed as a
   * second argument so a def can resolve a cross-master reference (e.g.
   * Vertical looking up its Division's display name); every def that
   * doesn't need it simply ignores the parameter.
   */
  toRow: (option: FeedOption, feed: Feed) => MasterRow;
  /** Title of a record (form heading). */
  primary: (row: MasterRow) => string;
};

const NAME_MAX = 120;
const CODE_MAX = 30;

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** Same formatting as the Amount/Annual cap columns, with "—" for null. */
const inrOrDash = (v: number | null): string =>
  v === null ? "—" : inr.format(v);

// The feed builds some strings with a template literal, so a missing value can
// arrive as the text "null" / "undefined" (e.g. budget description).
const text = (v: unknown): string | null => {
  if (v === undefined || v === null) return null;
  const out = String(v).trim();
  return out === "" || out === "null" || out === "undefined" ? null : out;
};

const num = (v: unknown): number | null =>
  v === undefined || v === null || v === "" || !Number.isFinite(Number(v))
    ? null
    : Number(v);

/** Same as `num`, but for fields the backend always defaults to 0 (never null). */
const numOrZero = (v: unknown): number => num(v) ?? 0;

const colName: ColumnDef = {
  key: "name",
  label: "Name",
  render: (r) => r.name,
};
const colCode: ColumnDef = {
  key: "code",
  label: "Code",
  render: (r) => r.code ?? "",
};
const colDivision: ColumnDef = {
  key: "division",
  label: "Division",
  render: (r) => r.division_name ?? "",
};

const baseRow = (o: FeedOption): MasterRow => ({
  id: String(o.value),
  name: String(o.label ?? ""),
  code: text(o.code),
  fiscal_year: null,
  id_desc: null,
  value: null,
  division_id: null,
  division_name: null,
});

const byName = { primary: (r: MasterRow) => r.name };

// Budget Master's budget_type choice has no backing master — just the two
// fixed values the backend's BudgetMaster.budgetType column accepts.
const BUDGET_TYPE_OPTIONS: StaticOption[] = [
  { value: "ZONAL", label: "Zonal" },
  { value: "VERTICAL", label: "Vertical" },
];

// Budget Master's SAP-vs-MAP comparison: one column per source, each line
// reading straight from row.budgetComparison. Declarative, same shape as
// `columns`/`fields` above, so adding or reordering a comparison line (or
// a whole column) is a config change here, not a MasterForm change. Field
// labels don't repeat "SAP"/"MAP" — the column heading already says that.
//
// Row numbers are shared across both columns by meaning (1=Total,
// 2=Committed, 3=Allocated, 4=Available) — MAP has no Total of its own,
// so it simply has no row-1 entry; the grid leaves that cell blank rather
// than letting MAP's Committed/Allocated/Available drift up a slot.
const budgetDetailFieldGroups: DetailFieldGroup[] = [
  {
    heading: "SAP",
    column: 1,
    fields: [
      {
        label: "Total (₹)",
        row: 1,
        render: (r) => inrOrDash(r.budgetComparison?.sapTotalAmount ?? null),
      },
      {
        label: "Committed (₹)",
        row: 2,
        render: (r) =>
          inrOrDash(r.budgetComparison?.sapCommittedAmount ?? null),
      },
      {
        label: "Allocated (₹)",
        row: 3,
        render: (r) =>
          inrOrDash(r.budgetComparison?.sapAllocatedAmount ?? null),
      },
      {
        label: "Available (₹)",
        row: 4,
        render: (r) =>
          inrOrDash(r.budgetComparison?.sapAvailableAmount ?? null),
      },
    ],
  },
  {
    heading: "MAP",
    column: 2,
    fields: [
      // Row 1 (Total) intentionally has no MAP entry — MAP has no total
      // of its own; sapTotalAmount is the only "total" this screen shows.
      {
        label: "Committed (₹)",
        row: 2,
        render: (r) =>
          inrOrDash(r.budgetComparison?.mapCommittedAmount ?? null),
      },
      {
        label: "Allocated (₹)",
        row: 3,
        render: (r) =>
          inrOrDash(r.budgetComparison?.mapAllocatedAmount ?? null),
      },
      {
        label: "Available (₹)",
        row: 4,
        render: (r) =>
          inrOrDash(r.budgetComparison?.mapAvailableAmount ?? null),
      },
    ],
  },
];

const toBudgetComparison = (o: FeedOption): BudgetComparison => ({
  sapTotalAmount: num(o.sapTotalAmount),
  sapCommittedAmount: num(o.sapCommittedAmount),
  sapAllocatedAmount: num(o.sapAllocatedAmount),
  sapAvailableAmount: num(o.sapAvailableAmount),
  mapCommittedAmount: numOrZero(o.mapCommittedAmount),
  mapAllocatedAmount: numOrZero(o.mapAllocatedAmount),
  mapAvailableAmount: num(o.mapAvailableAmount),
});

export const MASTER_DEFS: MasterDef[] = [
  {
    key: "branch",
    columns: [colName, colCode],
    feedKey: "branches",
    label: "Branches",
    singular: "branch",
    fieldsSummary: "name · code",
    searchPlaceholder: "Search name or code",
    fields: [
      { name: "name", label: "Name", required: true, maxLength: NAME_MAX },
      { name: "code", label: "Code", maxLength: CODE_MAX },
    ],
    toRow: baseRow,
    ...byName,
  },
  {
    key: "vertical",
    columns: [colName, colDivision],
    feedKey: "vertical",
    label: "Verticals",
    singular: "vertical",
    fieldsSummary: "name · division",
    searchPlaceholder: "Search vertical or division",
    // EOR carries no Vertical code (unlike Department's, which was always
    // admin-assigned) — optional here, unlike Branch/Cost Center's code.
    fields: [
      { name: "name", label: "Name", required: true, maxLength: NAME_MAX },
      { name: "code", label: "Code", maxLength: CODE_MAX },
      {
        name: "division_id",
        label: "Division",
        type: "select",
        optionsFeedKey: "divisions",
        payloadKey: "divisionId",
        required: true,
      },
    ],
    toRow: (o, feed) => {
      const divisionId = o.divisionId != null ? String(o.divisionId) : null;
      const division = feed.divisions?.find(
        (d) => String(d.value) === divisionId,
      );

      return {
        ...baseRow(o),
        division_id: divisionId,
        division_name: division ? String(division.label ?? "") : null,
      };
    },
    ...byName,
  },
  {
    key: "eventName",
    columns: [colName],
    feedKey: "eventNames",
    label: "Event Names",
    singular: "event name",
    fieldsSummary: "name",
    searchPlaceholder: "Search event name",
    fields: [
      { name: "name", label: "Name", required: true, maxLength: NAME_MAX },
    ],
    toRow: baseRow,
    ...byName,
  },
  {
    key: "budgetMaster",
    columns: [
      { key: "code", label: "Budget code", render: (r) => r.code ?? r.name },
      { key: "id_desc", label: "Description", render: (r) => r.id_desc ?? "" },
      {
        key: "fiscal_year",
        label: "Fiscal year",
        render: (r) => r.fiscal_year ?? "",
        hideIfEmpty: true,
      },
      {
        key: "value",
        label: "Amount (₹)",
        align: "right",
        render: (r) => (r.value !== null ? inr.format(r.value) : ""),
      },
    ],
    feedKey: "budgetMasters",
    label: "Budget",
    singular: "budget code",
    fieldsSummary: "code · description · amount",
    searchPlaceholder: "Search code or description",
    // The feed sends label = code, description = id_desc, budgetAmount = value.
    // (fiscal_year is not in the feed, so it is not shown; it can still be set.)
    fields: [
      {
        name: "code",
        label: "Budget code",
        required: true,
        maxLength: CODE_MAX,
      },
      {
        name: "fiscal_year",
        label: "Fiscal year",
        maxLength: 9,
        placeholder: "2026-27",
      },
      { name: "id_desc", label: "Description", maxLength: 200, wide: true },
      { name: "value", label: "Amount (₹)", type: "number" },
      {
        name: "budget_type",
        label: "Budget type",
        type: "select",
        options: BUDGET_TYPE_OPTIONS,
        payloadKey: "budgetType",
        required: true,
      },
      {
        name: "zone_id",
        label: "Zone",
        type: "select",
        optionsFeedKey: "zones",
        payloadKey: "zoneId",
        required: true,
        showIf: (values) => values.budget_type === "ZONAL",
      },
      {
        name: "vertical_id",
        label: "Vertical",
        type: "select",
        optionsFeedKey: "vertical",
        payloadKey: "verticalId",
        required: true,
        showIf: (values) => values.budget_type === "VERTICAL",
      },
    ],
    detailFieldGroups: budgetDetailFieldGroups,
    // budgetType/zoneId/verticalId: assumed camelCase on the feed, matching
    // how divisionId is already read for Vertical above — not yet verified
    // against the actual GET /master-data response for budgetMasters.
    toRow: (o) => ({
      id: String(o.value),
      name: String(o.label ?? ""),
      code: text(o.label),
      fiscal_year: text(o.fiscalYear),
      id_desc: text(o.description),
      value: num(o.budgetAmount),
      division_id: null,
      division_name: null,
      budget_type: text(o.budgetType),
      zone_id: o.zoneId != null ? String(o.zoneId) : null,
      vertical_id: o.verticalId != null ? String(o.verticalId) : null,
      budgetComparison: toBudgetComparison(o),
    }),
    primary: (r) => r.code ?? r.name,
  },
  {
    key: "division",
    columns: [colName],
    feedKey: "divisions",
    label: "Divisions",
    singular: "division",
    fieldsSummary: "name",
    searchPlaceholder: "Search division",
    fields: [
      { name: "name", label: "Name", required: true, maxLength: NAME_MAX },
    ],
    toRow: baseRow,
    ...byName,
  },
  {
    key: "designation",
    columns: [colName],
    feedKey: "designations",
    label: "Designations",
    singular: "designation",
    fieldsSummary: "name",
    searchPlaceholder: "Search designation",
    fields: [
      { name: "name", label: "Name", required: true, maxLength: NAME_MAX },
    ],
    toRow: baseRow,
    ...byName,
  },
  {
    key: "costCenter",
    columns: [colCode, colName],
    feedKey: "costCenters",
    label: "Cost Centers",
    singular: "cost center",
    fieldsSummary: "code · name",
    searchPlaceholder: "Search code or name",
    fields: [
      { name: "code", label: "Code", required: true, maxLength: CODE_MAX },
      { name: "name", label: "Name", required: true, maxLength: NAME_MAX },
    ],
    toRow: baseRow,
    ...byName,
  },
  {
    key: "zone",
    columns: [colName, colCode],
    feedKey: "zones",
    label: "Zones",
    singular: "zone",
    fieldsSummary: "name · code",
    searchPlaceholder: "Search name or code",
    fields: [
      { name: "name", label: "Name", required: true, maxLength: NAME_MAX },
      { name: "code", label: "Code", required: true, maxLength: CODE_MAX },
    ],
    toRow: baseRow,
    ...byName,
  },
  {
    key: "gradeEligibility",
    columns: [
      { key: "grade", label: "Grade", render: (r) => r.name },
      {
        key: "annualCap",
        label: "Annual cap (₹)",
        align: "right",
        render: (r) => (r.value !== null ? inr.format(r.value) : ""),
      },
    ],
    feedKey: "gradeEligibilities",
    label: "Grade Eligibility",
    singular: "grade",
    fieldsSummary: "grade · annual cap",
    searchPlaceholder: "Search grade",
    // Feed: label = grade, annualCap = the cap. The backend expects `grade`
    // and `annualCap` in the payload, hence payloadKey.
    fields: [
      {
        name: "name",
        label: "Grade",
        payloadKey: "grade",
        required: true,
        maxLength: 20,
      },
      {
        name: "value",
        label: "Annual cap (₹)",
        payloadKey: "annualCap",
        type: "number",
        required: true,
      },
    ],
    toRow: (o) => ({
      id: String(o.value),
      name: String(o.label ?? ""),
      code: null,
      fiscal_year: null,
      id_desc: null,
      value: num(o.annualCap),
      division_id: null,
      division_name: null,
    }),
    primary: (r) => r.name,
  },
];

export const DEFAULT_MASTER_KEY: MasterKey = "branch";

export const getMasterDef = (key: MasterKey): MasterDef =>
  MASTER_DEFS.find((def) => def.key === key) ?? MASTER_DEFS[0];

export const emptyFormValues = (): MasterFormValues => ({
  name: "",
  code: "",
  fiscal_year: "",
  id_desc: "",
  value: "",
  division_id: "",
  budget_type: "",
  zone_id: "",
  vertical_id: "",
});

export const rowToFormValues = (row: MasterRow): MasterFormValues => ({
  name: row.name ?? "",
  code: row.code ?? "",
  fiscal_year: row.fiscal_year ?? "",
  id_desc: row.id_desc ?? "",
  value: row.value === null ? "" : String(row.value),
  division_id: row.division_id ?? "",
  budget_type: row.budget_type ?? "",
  zone_id: row.zone_id ?? "",
  vertical_id: row.vertical_id ?? "",
});

/** Form values -> the `data` object POST /master-data/manage expects. */
export const buildPayloadData = (
  def: MasterDef,
  values: MasterFormValues,
): SaveMasterPayload["data"] => {
  const data: Record<string, string | number> = {};

  for (const field of def.fields) {
    if (field.showIf && !field.showIf(values)) continue;

    const raw = String(values[field.name] ?? "").trim();
    if (!raw) continue;

    data[field.payloadKey ?? field.name] =
      field.type === "number" ? Number(raw) : raw;
  }

  return data as SaveMasterPayload["data"];
};

/** Returns field-name → message. Empty object means valid. */
export const validateForm = (
  def: MasterDef,
  values: MasterFormValues,
): Partial<Record<FieldName, string>> => {
  const errors: Partial<Record<FieldName, string>> = {};

  for (const field of def.fields) {
    if (field.showIf && !field.showIf(values)) continue;

    const raw = String(values[field.name] ?? "").trim();

    if (field.required && !raw) {
      errors[field.name] = `${field.label} is required`;
      continue;
    }

    if (field.maxLength && raw.length > field.maxLength) {
      errors[field.name] =
        `${field.label} must be ${field.maxLength} characters or fewer`;
      continue;
    }

    if (field.type === "number" && raw) {
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) {
        errors[field.name] = `${field.label} must be a number, 0 or more`;
      }
    }
  }

  return errors;
};
