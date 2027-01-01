// modules/machine-telemetry/types/machineTelemetry.types.ts
//
// Mirrors the backend's response shapes exactly (see
// machineTelemetryDashboard.service.ts on the API side). Dates arrive as
// ISO strings over JSON — never typed as Date here, even though the
// backend computes them as Date objects; res.json() serializes them, and
// parsing back into a Date is left to whichever component actually needs
// to do date math.

export type FleetLocationRow = {
  machineSerialNumber: string;
  modelName: string | null;
  plant: string | null;
  custCode: string | null;
  siteLocation: string | null;
  isKeyAccount: boolean;
  latitude: number;
  longitude: number;
  pincode: string | null;
  hmr: number;
  dailyOperationHrs: number | null;
  lastReportedAt: string | null;
  readingGapDays: number | null;
};

// Just enough for a "compare these machines" picker — not the full
// FleetLocationRow (lat/long, hmr, pincode, etc.), which a picker never
// reads. See getFleetMachineList on the backend.
export type FleetMachineListItem = {
  machineSerialNumber: string;
  modelName: string | null;
};

// Narrows the Utilization page's machine picker — NOT passed through to
// getUtilizationTrends itself, since by the time that's called a single
// machine is already chosen. See FleetMachineListFilters on the backend.
export type FleetMachineListFilters = {
  modelIds?: string[];
  classifications?: FleetClassification[];
  custCodes?: string[];
};

// One option for the Fleet Map's model dropdown.
export type FleetModelOption = {
  modelId: string;
  modelName: string;
};

export type FleetClassification = "consite" | "insite" | "unclassified";

export type FleetLocationFilters = {
  plant?: string;
  isKeyAccount?: boolean;
  modelIds?: string[];
  classifications?: FleetClassification[];
  custCodes?: string[];
  machineSerialNumber?: string;
};

// One option for the Fleet Map's customer dropdown. custCode is a raw
// SAP/C4C code, not a resolved name — see getFleetCustomerOptions on the
// backend for why there's no clean customer-name field to show instead.
export type FleetCustomerOption = {
  custCode: string;
};

export type UtilizationSeriesPoint = {
  date: string; // "YYYY-MM-DD"
  dailyOperationHrs: number | null;
  hmr: number;
};

export type MachineUtilization = {
  machineSerialNumber: string;
  modelName: string | null;
  series: UtilizationSeriesPoint[];
};

export type UtilizationFilters = {
  dateFrom?: string; // "YYYY-MM-DD"
  dateTo?: string;
  machineSerialNumbers?: string[];
};

export type StaleMachine = {
  machineSerialNumber: string;
  modelName: string | null;
  plant: string | null;
  lastReportedAt: string;
  readingGapDays: number | null;
};

export type NeverReportedMachine = {
  machineSerialNumber: string;
  modelName: string | null;
  plant: string | null;
};

export type ClassificationCoverage = {
  consite: number;
  insite: number;
  unclassified: number;
};

export type DataHealthResult = {
  staleMachines: StaleMachine[];
  neverReported: NeverReportedMachine[];
  classificationCoverage: ClassificationCoverage;
};

// Kept local to this module rather than imported from a shared file —
// matches how admin/business-partners/utils/bp.types.ts and
// admin/users/user-management.types.ts each keep their own copy rather
// than sharing one global ApiEnvelope.
export type ApiEnvelope<T> = { data: T };

// ── Machine directory + detail ───────────────────────────────────────────
//
// Replaces the old StaleMachine/NeverReportedMachine split above with one
// derived status per machine, folded into a single filterable/paginated
// listing instead of two disconnected tables. See MachineStatus on the
// backend (machineTelemetryDashboard.service.ts) for how it's computed.

export type MachineStatus = "healthy" | "stale" | "never_reported";

export type MachineDirectoryFilters = {
  custCodes?: string[];
  modelIds?: string[];
  classifications?: FleetClassification[];
  statuses?: MachineStatus[];
  page?: number; // 1-based, default 1
  pageSize?: number; // default 20
};

export type MachineDirectoryRow = {
  machineSerialNumber: string;
  modelName: string | null;
  custCode: string | null;
  isConsiteMachine: boolean | null;
  plant: string | null;
  lastReportedAt: string | null;
  readingGapDays: number | null;
  status: MachineStatus;
};

export type MachineDirectoryResult = {
  rows: MachineDirectoryRow[];
  total: number;
  page: number;
  pageSize: number;
};

// Split by source -- mirrors the backend's gr_/in_/byd_ split on Machine
// itself (see machineTelemetryDashboard.service.ts). GR and ByD are two
// genuinely separate documents now, not one "newer wins" value, so this
// stays three nested groups rather than one flattened-back-together object.
export type MachineBillingGR = {
  productionOrderNo: string | null;
  orderDate: string | null;
  goodsReceiptDate: string | null;
  goodsReceiptValue: number | null;
};

export type MachineBillingInvoice = {
  invoiceNo: string | null;
  invoiceDate: string | null;
  invoiceValue: number | null;
};

export type MachineBillingByD = {
  invoiceNo: string | null;
  invoiceDate: string | null;
  invoiceValue: number | null;
};

export type MachineBilling = {
  gr: MachineBillingGR;
  in: MachineBillingInvoice;
  byd: MachineBillingByD;
};

export type MachineLocation = {
  siteLocation: string | null;
  pincode: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type MachineDetail = {
  machineSerialNumber: string;
  modelName: string | null;
  custCode: string | null;
  isConsiteMachine: boolean | null;
  isKeyAccount: boolean;
  plant: string | null;
  status: MachineStatus;
  lastReportedAt: string | null;
  readingGapDays: number | null;
  billing: MachineBilling;
  location: MachineLocation;
};

// ── Business Partner analytics ───────────────────────────────────────────
//
// Mirrors the backend's two split types exactly (see section 5 of
// machineTelemetryDashboard.service.ts). Used to be one combined
// BusinessPartnerAnalytics type returned by one endpoint; split in two so
// the BP Analytics page's Machines accordion/donut and Activities
// accordion/donut can each key their own React Query hook off the type
// that matches what that hook actually fetches.

export type BPAnalyticsKpis = {
  totalMachines: number;
  healthy: number;
  stale: number;
  neverReported: number;
  /** Sum of Machine.in_invoiceValue across every machine belonging to
   * this business partner (not just the current page of the Machines
   * listing). Plain integer total — format it for display, don't show it
   * raw. */
  totalRevenue: number;
};

export type BPModelBreakdownItem = {
  modelName: string | null;
  machineCount: number;
};

export type BPUsageTrendPoint = {
  date: string; // "YYYY-MM-DD"
  totalDailyOperationHrs: number;
};

export type BPActivityStatusBreakdownItem = {
  activityStatusName: string;
  count: number;
};

// Fast, DB-only half — see getBusinessPartnerMachineAnalytics on the
// backend.
export type BusinessPartnerMachineAnalytics = {
  kpis: BPAnalyticsKpis;
  modelBreakdown: BPModelBreakdownItem[];
  usageTrend: BPUsageTrendPoint[];
};

// Slow, Mobility-backed half — see getBusinessPartnerActivityAnalytics on
// the backend.
export type BusinessPartnerActivityAnalytics = {
  activities: {
    resolvable: boolean;
    statusBreakdown: BPActivityStatusBreakdownItem[];
  };
};

// A single optional dateFrom/dateTo pair, applied to both endpoints'
// windows when given — see parseBusinessPartnerAnalyticsQuery on the
// backend for why there's one shared override rather than two. Shared by
// both the machine and activity analytics calls/hooks.
export type BusinessPartnerAnalyticsFilters = {
  dateFrom?: string; // "YYYY-MM-DD"
  dateTo?: string;
};
