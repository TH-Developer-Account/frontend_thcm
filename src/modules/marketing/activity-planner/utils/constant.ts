// utils/constant.ts
// Activity Planner constants: routes, filters, options, comment formatting,
// status lists and line-item column presets.
import { ClipboardCheck, ClipboardList, ListFilter } from "lucide-react";

import type { ColumnConfig, EpcFilters } from "../types/epc.types";
import {
  createActivityActionOptions,
  createEntityStatusOptions,
} from "./status";

/* ========================================================================== */
/*                                   Routes                                   */
/* ========================================================================== */

// NOTE (DRY cleanup): `epc_api_routes` (`{ epc_listing_route: "/epc" }`) was
// also removed from here — zero importers; the EPC API client hardcodes its
// own "/epc" base path directly rather than reading it from here.
//
// `ACTIVITY_PLANNER_ROUTES` was removed too — it
// duplicated the exact same three routes as `EPC_LISTING_PATH`,
// `EPC_DETAIL_PATH`, and `EPC_FORMS_WIZARD_PATH` further down this file —
// and had zero importers anywhere in the project; every real call site
// (ActivityFormView.tsx, ActivityPlannerPage.tsx, EPCActionMenu.tsx,
// epcClarification.ts) already uses the latter three. If a `list`/`create`
// path constant is needed, add it alongside EPC_LISTING_PATH below rather
// than reviving a second routes object.

/* ========================================================================== */
/*                          Products / sections / CRF                         */
/* ========================================================================== */

export const CRF_CATEGORIES = [
  { title: "Printed Materials", value: "PRINTED_MATERIAL" },
  { title: "Souvenirs", value: "SOUVENIR" },
  { title: "Artworks", value: "ARTWORK" },
];

export const PRODUCT_TYPES = {
  CRF: "CRF",
  EPF: "EPF",
} as const;

export const EVENT_OVERHEAD_CATEGORY = "EVENT_OVERHEAD";

export const EDITING_SECTIONS = {
  EPC: "epc",
  CRF: "crf",
  EPF: "epf",
} as const;

export type EditingSection =
  | (typeof EDITING_SECTIONS)[keyof typeof EDITING_SECTIONS]
  | null;

/* ========================================================================== */
/*                     Line-item attachment (EPF — see                       */
/*                     lineItemAttachment.helper.ts on the backend)           */
/* ========================================================================== */

// Mirrors the backend's LINE_ITEM_ATTACHMENT_MIME_TYPES / _MAX_BYTES
// (modules/map/lineItemAttachment.helper.ts) so the file picker rejects an
// obviously-wrong file before ever hitting the network — the server remains
// the actual source of truth and re-validates both on upload.
export const LINE_ITEM_ATTACHMENT_ACCEPT = ".jpg,.jpeg,.pdf";

export const LINE_ITEM_ATTACHMENT_MIME_TYPES = [
  "image/jpeg",
  "application/pdf",
];

export const LINE_ITEM_ATTACHMENT_MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/* ========================================================================== */
/*                           Line-item column presets                         */
/* ========================================================================== */

export const DEFAULT_COLUMNS: ColumnConfig[] = [
  { key: "sno", label: "SNo", colSpan: 1 },
  { key: "partNumber", label: "Part No.", colSpan: 2 },
  { key: "particular", label: "Particulars", colSpan: 3 },
  { key: "description", label: "Description", colSpan: 2, editable: true },
  { key: "rate", label: "Rate", colSpan: 1, align: "right", editable: true },
  { key: "quantity", label: "Qty", colSpan: 1, align: "right", editable: true },
  { key: "total", label: "Total", colSpan: 1, align: "right" },
  { key: "actions", label: "Action", colSpan: 1, align: "center" },
];

// Overhead lines are a single proposer-entered ₹ amount, not quantity × a
// catalog rate (see epf.controller.ts's createEPF/updateEPF) — so there is
// no Qty/Total column here. The `rate` key is kept as-is (only the label
// changes) so this stays wired straight into LineItemOption.rate /
// EpfLineItemPayload's `amount: item.rate` (epf.payload.ts) without
// touching either shape.
export const OVERHEAD_COLUMNS: ColumnConfig[] = [
  { key: "sno", label: "SNo", colSpan: 1 },
  { key: "partNumber", label: "Part No.", colSpan: 2 },
  { key: "particular", label: "Particulars", colSpan: 2 },
  { key: "description", label: "Description", colSpan: 2, editable: true },
  { key: "rate", label: "Amount", colSpan: 1, align: "right", editable: true },
  { key: "quotation", label: "File", colSpan: 3, align: "center" },
  { key: "actions", label: "Action", colSpan: 1, align: "center" },
];

export const ARTWORK_COLUMNS: ColumnConfig[] = [
  { key: "sno", label: "SNo", colSpan: 1 },
  { key: "partNumber", label: "Part No.", colSpan: 2 },
  { key: "particular", label: "Particulars", colSpan: 2 },
  { key: "description", label: "Description", colSpan: 2, editable: true },
  {
    key: "width",
    label: "Width",
    colSpan: 1,
    align: "right",
    editable: true,
    disabled: true,
  },
  {
    key: "height",
    label: "Height",
    colSpan: 1,
    align: "right",
    editable: true,
  },
  { key: "unit", label: "Unit", colSpan: 1, align: "right" },
  { key: "quantity", label: "Quantity", colSpan: 1, align: "right" },
  { key: "actions", label: "Action", colSpan: 1, align: "center" },
];

// Map category value → column preset
export const CATEGORY_COLUMNS: Record<string, ColumnConfig[]> = {
  EVENT_OVERHEAD: OVERHEAD_COLUMNS,
  ARTWORK: ARTWORK_COLUMNS,
  // add more as needed
};

/* ========================================================================== */
/*                               Listing filters                              */
/* ========================================================================== */

export type EpcListFilterValue = "createdByMe" | "pendingOnMe" | "approvedByMe";
export type EpcListFilter = "pendingOnMe" | "createdByMe" | "approvedByMe";

export const epcListFilterOptions = [
  {
    value: "pendingOnMe",
    label: "Pending on me",
    shortLabel: "Pending",
    tooltipLabel: "View EPC requests created by me",
    Icon: ClipboardList,
  },
  {
    value: "createdByMe",
    label: "Created by me",
    shortLabel: "Created",
    tooltipLabel: "View EPC requests created by me",
    Icon: ClipboardCheck,
  },
  {
    value: "approvedByMe",
    label: "Approved by me",
    shortLabel: "Approved",
    tooltipLabel: "View EPC requests approved by me",
    Icon: ListFilter,
  },
] as const;

export const EMPTY_EPC_FILTERS: EpcFilters = {
  status: [],
  zone: [],
  eventType: [],
  eventDateFrom: "",
  eventDateTo: "",
  createdDate: "",
};

/* ========================================================================== */
/*                          Event outcome / deviation                         */
/* ========================================================================== */

export const eventOutcomeOptions = [
  { label: "Select..", value: "" },
  { label: "Conducted", value: "CONDUCTED" },
  { label: "Not Conducted", value: "CANCELLED" },
];

export const eventDeviationOptions = [
  { label: "Select..", value: "" },
  { label: "Required", value: "REQUIRED" },
  { label: "Not Required", value: "NOT_REQUIRED" },
];

/* ========================================================================== */
/*                          Comment editor formatting                         */
/* ========================================================================== */

export const EMOJIS = [
  "👍",
  "❤️",
  "😊",
  "🎉",
  "✅",
  "🔥",
  "👏",
  "💡",
  "⚠️",
  "📎",
  "📋",
  "🔍",
  "💬",
  "📌",
  "🚀",
  "⭐",
  "✨",
  "🙏",
  "👀",
  "💯",
  "🤔",
  "😅",
  "🙌",
  "📊",
  "📝",
  "🔗",
  "✔️",
  "❌",
  "⏰",
  "📅",
];

// NOTE (DRY cleanup): `FormatType`, `FORMAT_ACTIONS`, `FORMAT_WRAP`, and
// `FORMAT_CURSOR_OFFSET` were removed from here. They had no consumer
// anywhere in the project — the actual comment editor (RichTextareaInput.tsx)
// only ships emoji + mention + send, no bold/italic/code/bullet toolbar — and
// the file's own prior comment already said as much. If a formatting toolbar
// is ever built, re-add this block (or a cleaner version of it) in whichever
// file hosts that toolbar component, not here.

/* ========================================================================== */
/*                           Status lists & options                           */
/* ========================================================================== */

export const status = {
  PENDING: "Pending",
  REPORT_SUBMITTED: "Report Submitted",
  APPROVED: "Approved",
  SUBMITTED: "Submitted",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
  CONDUCTED: "Conducted",
  NOT_CONDUCTED: "Cancelled",
  VALIDATED: "Validated",
  CLARIFIED: "Clarified",
  IN_PROGRESS: "In Progress",
  DEVIATION_IN_PROGRESS: "Deviated",
  CLARIFY_REPORT: "Report Clarified",
  CLOSED: "Closed",
} as const;

export const EPC_STATUSES = [
  "PENDING",
  "SUBMITTED",
  "IN_PROGRESS",
  "APPROVED",
  "REJECTED",
  "CLARIFY",
  "CONDUCTED",
  "CANCELLED",
  "COMPLETED",
  "VALIDATED",
  "REPORT_SUBMITTED",
  "REPORT_RESUBMITTED",
  "REPORT_VALIDATED",
  "REPORT_REJECTED",
  "REPORT_CLARIFICATION_REQUESTED",
  "DEVIATION_RAISED",
  "DEVIATION_IN_PROGRESS",
  "CLOSED",
  "NOT_CONDUCTED",
] as const;

export const REPORT_STATUSES = [
  "SUBMITTED",
  "VALIDATED",
  "REJECTED",
  "CLARIFICATION_REQUESTED",
] as const;

export const ACTIVITY_ACTIONS = [
  "EPC_CREATED",
  "EPC_UPDATED",
  "EPF_CREATED",
  "EPF_UPDATED",
  "CRF_CREATED",
  "CRF_UPDATED",
  "EPC_RESUBMITTED",
  "EPC_CONDUCTED",
  "EPC_CANCELLED",
  "REPORT_SUBMITTED",
  "REPORT_RESUBMITTED",
  "REPORT_VALIDATED",
  "REPORT_REJECTED",
  "REPORT_CLARIFICATION_REQUESTED",
  "EPC_CLOSED",
  "APPROVED",
  "REJECTED",
  "CLARIFY",
  "DEVIATION_RAISED",
] as const;

export type EpcStatus = (typeof EPC_STATUSES)[number];
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

export const epcStatusOptions = createEntityStatusOptions(EPC_STATUSES);
export const reportStatusOptions = createEntityStatusOptions(REPORT_STATUSES);
export const activityActionOptions =
  createActivityActionOptions(ACTIVITY_ACTIONS);
/* ------------------------------------------------------------------ */
/*                    Activity planner route paths                     */
/* ------------------------------------------------------------------ */

export const EPC_LISTING_PATH = "/marketing/activity-planner/listing";
export const EPC_LEADS_VIEW_PATH = "/marketing/activity-planner/leads/view";
export const EPC_DETAIL_PATH = (epcId: string) =>
  `/marketing/activity-planner/${epcId}`;

/** Which menu option opened the wizard ("Add CRF" / "Add EPF"). Title only. */
export type EpcWizardIntent = "epc" | "crf" | "epf";

export const EPC_FORMS_WIZARD_PATH = (epcId: string, start: EpcWizardIntent) =>
  `/marketing/activity-planner/${epcId}/add-forms?start=${start}`;
