// modules/machine-telemetry/api/machineTelemetryDashboard.api.ts
//
// Thin HTTP layer for the dashboard read endpoints (see the backend's
// machineTelemetryDashboard.routes.ts). Same shape as
// admin/business-partners/api/businessPartner.api.ts: ServerAxios +
// unwrapData() to handle either a bare value or a {data: T} envelope.
//
// NOTE: adjust the ServerAxios import path below if this module ends up
// nested at a different depth than assumed here — same caveat
// useNotifications.ts already carries in this codebase for the same
// reason.
import { ServerAxios } from "../../../services/ServerAxios";

import type {
  ApiEnvelope,
  BusinessPartnerMachineAnalytics,
  BusinessPartnerActivityAnalytics,
  BusinessPartnerAnalyticsFilters,
  DataHealthResult,
  FleetCustomerOption,
  FleetLocationFilters,
  FleetLocationRow,
  FleetMachineListFilters,
  FleetMachineListItem,
  FleetModelOption,
  MachineDetail,
  MachineDirectoryFilters,
  MachineDirectoryResult,
  MachineUtilization,
  UtilizationFilters,
} from "../types/machineTelemetry.types";

const BASE_URL = "/machine-telemetry";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Same depth-2 unwrap as common/common.api.ts's unwrapData — handles a
// bare value or a {data: T} envelope without needing to know which one
// the backend sent.
function unwrapData<T>(value: unknown): T {
  let current = value;
  for (let depth = 0; depth < 2; depth += 1) {
    if (!isRecord(current) || !("data" in current)) break;
    current = current.data;
  }
  return current as T;
}

export const machineTelemetryKeys = {
  all: ["machine-telemetry"] as const,
  fleetLocations: (filters: FleetLocationFilters) =>
    [...machineTelemetryKeys.all, "fleet-locations", filters] as const,
  fleetMachineList: (filters: FleetMachineListFilters) =>
    [...machineTelemetryKeys.all, "fleet-machines", filters] as const,
  fleetModelOptions: () =>
    [...machineTelemetryKeys.all, "fleet-models"] as const,
  fleetCustomerOptions: () =>
    [...machineTelemetryKeys.all, "fleet-customers"] as const,
  utilization: (filters: UtilizationFilters) =>
    [...machineTelemetryKeys.all, "utilization", filters] as const,
  dataHealth: (staleThresholdDays?: number) =>
    [...machineTelemetryKeys.all, "data-health", staleThresholdDays] as const,
  machineDirectory: (filters: MachineDirectoryFilters) =>
    [...machineTelemetryKeys.all, "machine-directory", filters] as const,
  machineDetail: (machineSerialNumber: string) =>
    [
      ...machineTelemetryKeys.all,
      "machine-detail",
      machineSerialNumber,
    ] as const,
  // Two independent query keys replacing the old single
  // businessPartnerAnalytics key — matching the backend's two endpoints
  // (see machineTelemetryDashboard.service.ts section 5's header comment).
  // Kept as two distinct key-factory entries, not one with a sub-kind
  // param, so each query can be invalidated/refetched independently
  // without accidentally touching the other.
  businessPartnerMachineAnalytics: (
    businessPartnerId: string,
    filters: BusinessPartnerAnalyticsFilters,
  ) =>
    [
      ...machineTelemetryKeys.all,
      "business-partner-machine-analytics",
      businessPartnerId,
      filters,
    ] as const,
  businessPartnerActivityAnalytics: (
    businessPartnerId: string,
    filters: BusinessPartnerAnalyticsFilters,
  ) =>
    [
      ...machineTelemetryKeys.all,
      "business-partner-activity-analytics",
      businessPartnerId,
      filters,
    ] as const,
};

export const machineTelemetryDashboardApi = {
  getFleetLocations: async (
    filters: FleetLocationFilters = {},
  ): Promise<FleetLocationRow[]> => {
    const response = await ServerAxios.get<
      FleetLocationRow[] | ApiEnvelope<FleetLocationRow[]>
    >(`${BASE_URL}/fleet/locations`, {
      params: {
        plant: filters.plant,
        isKeyAccount: filters.isKeyAccount,
        // Comma-joined, not passed as arrays — same Axios array-param
        // serialization issue already fixed for the Utilization page's
        // machineSerialNumbers (see getUtilizationTrends below): Axios's
        // default serializer would send modelIds[]=a&modelIds[]=b, which
        // the backend's splitCommaList never reads as modelIds.
        modelIds: filters.modelIds?.join(","),
        classifications: filters.classifications?.join(","),
        custCodes: filters.custCodes?.join(","),
        machineSerialNumber: filters.machineSerialNumber,
      },
    });

    return unwrapData(response.data);
  },

  getFleetMachineList: async (
    filters: FleetMachineListFilters = {},
  ): Promise<FleetMachineListItem[]> => {
    const response = await ServerAxios.get<
      FleetMachineListItem[] | ApiEnvelope<FleetMachineListItem[]>
    >(`${BASE_URL}/fleet/machines`, {
      // Comma-joined for the same reason as getFleetLocations' array
      // params above — Axios's default serializer would otherwise send
      // bracket-suffixed keys the backend's splitCommaList never reads.
      params: {
        modelIds: filters.modelIds?.join(","),
        classifications: filters.classifications?.join(","),
        custCodes: filters.custCodes?.join(","),
      },
    });

    return unwrapData(response.data);
  },

  getFleetModelOptions: async (): Promise<FleetModelOption[]> => {
    const response = await ServerAxios.get<
      FleetModelOption[] | ApiEnvelope<FleetModelOption[]>
    >(`${BASE_URL}/fleet/models`);

    return unwrapData(response.data);
  },

  getFleetCustomerOptions: async (): Promise<FleetCustomerOption[]> => {
    const response = await ServerAxios.get<
      FleetCustomerOption[] | ApiEnvelope<FleetCustomerOption[]>
    >(`${BASE_URL}/fleet/customers`);

    return unwrapData(response.data);
  },

  getUtilizationTrends: async (
    filters: UtilizationFilters = {},
  ): Promise<MachineUtilization[]> => {
    const response = await ServerAxios.get<
      MachineUtilization[] | ApiEnvelope<MachineUtilization[]>
    >(`${BASE_URL}/utilization`, {
      params: {
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        // Joined into one comma-separated string rather than passed as an
        // array — Axios's default params serializer encodes an array
        // value as machineSerialNumbers[]=A&machineSerialNumbers[]=B
        // (bracket suffix), which the backend never reads as
        // machineSerialNumbers, so the filter silently vanished. The
        // backend's splitCommaList already accepts a single comma-joined
        // string, so this sidesteps the serializer entirely instead of
        // fighting it.
        machineSerialNumbers: filters.machineSerialNumbers?.join(","),
      },
    });

    return unwrapData(response.data);
  },

  getDataHealth: async (
    staleThresholdDays?: number,
  ): Promise<DataHealthResult> => {
    const response = await ServerAxios.get<
      DataHealthResult | ApiEnvelope<DataHealthResult>
    >(`${BASE_URL}/health`, {
      params: { staleThresholdDays },
    });

    return unwrapData(response.data);
  },

  getMachineDirectory: async (
    filters: MachineDirectoryFilters = {},
  ): Promise<MachineDirectoryResult> => {
    const response = await ServerAxios.get<
      MachineDirectoryResult | ApiEnvelope<MachineDirectoryResult>
    >(`${BASE_URL}/health/machines`, {
      params: {
        // Comma-joined for the same reason as every other array filter in
        // this file — Axios's default serializer would otherwise send
        // bracket-suffixed keys the backend's splitCommaList never reads.
        custCodes: filters.custCodes?.join(","),
        modelIds: filters.modelIds?.join(","),
        classifications: filters.classifications?.join(","),
        statuses: filters.statuses?.join(","),
        page: filters.page,
        pageSize: filters.pageSize,
      },
    });

    return unwrapData(response.data);
  },

  getMachineDetail: async (
    machineSerialNumber: string,
  ): Promise<MachineDetail> => {
    const response = await ServerAxios.get<
      MachineDetail | ApiEnvelope<MachineDetail>
    >(`${BASE_URL}/machines/${encodeURIComponent(machineSerialNumber)}`);

    return unwrapData(response.data);
  },

  // Two independent calls replacing the old single
  // getBusinessPartnerAnalytics — matching the backend's split
  // (machineTelemetryDashboard.service.ts section 5). The fast, DB-only
  // call below hits /analytics/machines; the slow, Mobility-backed one
  // hits /analytics/activities. Each is its own React Query hook (see
  // useMachineTelemetryQueries.ts) so a slow activities fetch never
  // blocks the machines side from rendering.
  getBusinessPartnerMachineAnalytics: async (
    businessPartnerId: string,
    filters: BusinessPartnerAnalyticsFilters = {},
  ): Promise<BusinessPartnerMachineAnalytics> => {
    const response = await ServerAxios.get<
      | BusinessPartnerMachineAnalytics
      | ApiEnvelope<BusinessPartnerMachineAnalytics>
    >(
      `${BASE_URL}/business-partner/${encodeURIComponent(businessPartnerId)}/analytics/machines`,
      {
        params: {
          dateFrom: filters.dateFrom,
          dateTo: filters.dateTo,
        },
      },
    );

    return unwrapData(response.data);
  },

  getBusinessPartnerActivityAnalytics: async (
    businessPartnerId: string,
    filters: BusinessPartnerAnalyticsFilters = {},
  ): Promise<BusinessPartnerActivityAnalytics> => {
    const response = await ServerAxios.get<
      | BusinessPartnerActivityAnalytics
      | ApiEnvelope<BusinessPartnerActivityAnalytics>
    >(
      `${BASE_URL}/business-partner/${encodeURIComponent(businessPartnerId)}/analytics/activities`,
      {
        params: {
          dateFrom: filters.dateFrom,
          dateTo: filters.dateTo,
        },
      },
    );

    return unwrapData(response.data);
  },
};
