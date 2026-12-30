// modules/machine-telemetry/hooks/useMachineTelemetryQueries.ts
//
// react-query wrappers for the dashboard endpoints — same shape as
// admin/business-partners/hooks/useBusinessPartnerQueries.ts. All are
// reads with no mutations, so there's no companion *Mutations.ts file.
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  machineTelemetryDashboardApi,
  machineTelemetryKeys,
} from "../api/machineTelemetryDashboard.api";
import type {
  BusinessPartnerAnalyticsFilters,
  FleetLocationFilters,
  FleetMachineListFilters,
  MachineDirectoryFilters,
  UtilizationFilters,
} from "../types/machineTelemetry.types";

// Fleet locations and data health change at most once a day (the sync
// runs once nightly) — staleTime matches that instead of react-query's
// default of refetching on every mount/focus, which would just re-hit the
// API for data that hasn't moved since the last sync.
const DASHBOARD_QUERY_OPTIONS = {
  staleTime: 5 * 60 * 1000,
  refetchOnWindowFocus: false,
} as const;

// Shared by every hook below that a page may want to hold off firing
// entirely (not just hide the result) until some precondition is met —
// e.g. nothing selected yet in a picker, rather than fetching an unneeded
// default set on mount and discarding it.
type QueryEnabledOptions = {
  enabled?: boolean;
};

export const useFleetLocations = (
  filters: FleetLocationFilters = {},
  options: QueryEnabledOptions = {},
) => {
  return useQuery({
    queryKey: machineTelemetryKeys.fleetLocations(filters),
    queryFn: () => machineTelemetryDashboardApi.getFleetLocations(filters),
    enabled: options.enabled ?? true,
    ...DASHBOARD_QUERY_OPTIONS,
  });
};

// Powers the Utilization page's machine picker — a much lighter call
// than useFleetLocations, which the picker doesn't need (it never reads
// lat/long, hmr, pincode, etc.). `filters` narrows which machines show up
// in the picker (Model/Classification/Customer); it's a plain argument
// rather than going through QueryEnabledOptions, since this query doesn't
// need an on/off switch — the empty-filters case ("no narrowing yet") is
// still a perfectly good, lightweight list to fetch and show, unlike
// useFleetLocations' unfiltered case.
export const useFleetMachineList = (filters: FleetMachineListFilters = {}) => {
  return useQuery({
    queryKey: machineTelemetryKeys.fleetMachineList(filters),
    queryFn: () => machineTelemetryDashboardApi.getFleetMachineList(filters),
    ...DASHBOARD_QUERY_OPTIONS,
  });
};

// Powers the Fleet Map's model dropdown.
export const useFleetModelOptions = () => {
  return useQuery({
    queryKey: machineTelemetryKeys.fleetModelOptions(),
    queryFn: () => machineTelemetryDashboardApi.getFleetModelOptions(),
    ...DASHBOARD_QUERY_OPTIONS,
  });
};

// Powers the Fleet Map's customer dropdown.
export const useFleetCustomerOptions = () => {
  return useQuery({
    queryKey: machineTelemetryKeys.fleetCustomerOptions(),
    queryFn: () => machineTelemetryDashboardApi.getFleetCustomerOptions(),
    ...DASHBOARD_QUERY_OPTIONS,
  });
};

export const useUtilizationTrends = (
  filters: UtilizationFilters = {},
  options: QueryEnabledOptions = {},
) => {
  return useQuery({
    queryKey: machineTelemetryKeys.utilization(filters),
    queryFn: () => machineTelemetryDashboardApi.getUtilizationTrends(filters),
    enabled: options.enabled ?? true,
    ...DASHBOARD_QUERY_OPTIONS,
  });
};

export const useDataHealth = (staleThresholdDays?: number) => {
  return useQuery({
    queryKey: machineTelemetryKeys.dataHealth(staleThresholdDays),
    queryFn: () =>
      machineTelemetryDashboardApi.getDataHealth(staleThresholdDays),
    ...DASHBOARD_QUERY_OPTIONS,
  });
};

// Powers the Data Health page's paginated/filterable machine listing.
// placeholderData: keepPreviousData — same convention as
// usePaginatedUsers/usePaginatedProfiles elsewhere in this app: keeps the
// current page's rows on screen while the next page/filter is in flight,
// instead of the total momentarily dropping to 0 and the table flashing
// its empty state on every page click.
export const useMachineDirectory = (filters: MachineDirectoryFilters = {}) => {
  return useQuery({
    queryKey: machineTelemetryKeys.machineDirectory(filters),
    queryFn: () => machineTelemetryDashboardApi.getMachineDirectory(filters),
    placeholderData: keepPreviousData,
    ...DASHBOARD_QUERY_OPTIONS,
  });
};

// Powers the per-machine detail page (Data Health row click-through).
export const useMachineDetail = (machineSerialNumber: string) => {
  return useQuery({
    queryKey: machineTelemetryKeys.machineDetail(machineSerialNumber),
    queryFn: () =>
      machineTelemetryDashboardApi.getMachineDetail(machineSerialNumber),
    enabled: Boolean(machineSerialNumber),
    ...DASHBOARD_QUERY_OPTIONS,
  });
};

// Two independent hooks powering the Business Partner Analytics page,
// replacing the old single useBusinessPartnerAnalytics — matching the
// backend's split into getBusinessPartnerMachineAnalytics (fast, DB-only)
// and getBusinessPartnerActivityAnalytics (slow, Mobility-backed). See
// machineTelemetryDashboard.service.ts section 5's header comment for the
// full reasoning. Each hook has its own `enabled`/isLoading, so the page
// can render the Machines accordion + "Models in fleet" donut as soon as
// the fast query resolves, independent of however long the Activities
// side takes — neither hook waits on the other.
//
// Both still default enabled to "only once a BP is actually selected",
// same as the old combined hook — there's nothing to fetch before a BP is
// chosen in the page's search/dropdown.

export const useBusinessPartnerMachineAnalytics = (
  businessPartnerId: string,
  filters: BusinessPartnerAnalyticsFilters = {},
  options: QueryEnabledOptions = {},
) => {
  return useQuery({
    queryKey: machineTelemetryKeys.businessPartnerMachineAnalytics(
      businessPartnerId,
      filters,
    ),
    queryFn: () =>
      machineTelemetryDashboardApi.getBusinessPartnerMachineAnalytics(
        businessPartnerId,
        filters,
      ),
    enabled: (options.enabled ?? true) && Boolean(businessPartnerId),
    ...DASHBOARD_QUERY_OPTIONS,
  });
};

export const useBusinessPartnerActivityAnalytics = (
  businessPartnerId: string,
  filters: BusinessPartnerAnalyticsFilters = {},
  options: QueryEnabledOptions = {},
) => {
  return useQuery({
    queryKey: machineTelemetryKeys.businessPartnerActivityAnalytics(
      businessPartnerId,
      filters,
    ),
    queryFn: () =>
      machineTelemetryDashboardApi.getBusinessPartnerActivityAnalytics(
        businessPartnerId,
        filters,
      ),
    enabled: (options.enabled ?? true) && Boolean(businessPartnerId),
    ...DASHBOARD_QUERY_OPTIONS,
  });
};
