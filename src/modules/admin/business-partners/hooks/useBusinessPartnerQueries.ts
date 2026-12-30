import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  businessPartnerApi,
  businessPartnerKeys,
} from "../api/businessPartner.api";

import {
  mapBusinessPartnerView,
  normalizeListingParams,
} from "../utils/businessPartner.mapper";

import type {
  BPActivitiesParams,
  BPMachinesParams,
  BusinessPartnerListingParams,
} from "../utils/bp.types";

const BUSINESS_PARTNER_QUERY_OPTIONS = {
  staleTime: Infinity,
  refetchOnMount: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const useBusinessPartnerListing = (
  params: BusinessPartnerListingParams = {},
) => {
  const normalizedParams = normalizeListingParams(params);

  return useQuery({
    queryKey: businessPartnerKeys.list(normalizedParams),
    queryFn: () => businessPartnerApi.list(normalizedParams),
    placeholderData: keepPreviousData,
    ...BUSINESS_PARTNER_QUERY_OPTIONS,
  });
};

export const useBusinessPartner = (businessPartnerId?: string | null) => {
  const normalizedId = businessPartnerId?.trim() ?? "";

  return useQuery({
    queryKey: businessPartnerKeys.detail(normalizedId),
    queryFn: () => businessPartnerApi.getById(normalizedId),
    enabled: Boolean(normalizedId),
    ...BUSINESS_PARTNER_QUERY_OPTIONS,
  });
};

export const useBusinessPartnerView = (businessPartnerId?: string | null) => {
  const normalizedId = businessPartnerId?.trim() ?? "";

  return useQuery({
    queryKey: businessPartnerKeys.detail(normalizedId),
    queryFn: () => businessPartnerApi.getById(normalizedId),
    select: mapBusinessPartnerView,
    enabled: Boolean(normalizedId),
    ...BUSINESS_PARTNER_QUERY_OPTIONS,
  });
};

// -----------------------------------------------------------------------------
// BP Dashboard — Machines tab
//
// Server-paginated: each page/pageSize combination is its own query key
// (same pattern as useBusinessPartnerListing above), so flipping pages
// re-fetches that specific page rather than paginating a client-side
// array. keepPreviousData keeps the old page's rows on screen while the
// next page loads, instead of the table flashing to a loading state.
// -----------------------------------------------------------------------------

export const useBusinessPartnerMachines = (
  businessPartnerId: string | null | undefined,
  params: BPMachinesParams,
) => {
  const normalizedId = businessPartnerId?.trim() ?? "";

  return useQuery({
    queryKey: businessPartnerKeys.machines(normalizedId, params),
    queryFn: () => businessPartnerApi.getMachines(normalizedId, params),
    enabled: Boolean(normalizedId),
    placeholderData: keepPreviousData,
    ...BUSINESS_PARTNER_QUERY_OPTIONS,
  });
};

// -----------------------------------------------------------------------------
// BP Dashboard — Activities tab
//
// Deliberately NOT spread with BUSINESS_PARTNER_QUERY_OPTIONS — this is a
// live read from an external system (Mobility) that varies by date range
// and page, so it should refetch on each param change rather than serve a
// stale cached page indefinitely the way the rest of this module does.
// -----------------------------------------------------------------------------

export const useBusinessPartnerActivities = (
  businessPartnerId: string | null | undefined,
  params: BPActivitiesParams,
) => {
  const normalizedId = businessPartnerId?.trim() ?? "";

  return useQuery({
    queryKey: businessPartnerKeys.activities(normalizedId, params),
    queryFn: () => businessPartnerApi.getActivities(normalizedId, params),
    enabled: Boolean(normalizedId),
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });
};
