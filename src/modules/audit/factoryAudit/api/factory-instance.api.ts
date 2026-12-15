// modules/audit/factoryAudit/api/factory-instance.api.ts
//
// "Schedule a factory audit" + dashboard HTTP operations.
//
// scheduleAudit (POST /instances) and listInstances (GET /instances) are
// both confirmed against modules/factory-audit/factoryAudit.services.ts
// (scheduleFactoryAuditInstance, listFactoryAuditInstances) and the API
// table in factory-audit-fe-context.md §10 — path and envelope are not
// guessed for either.
//
// getVendorOptions does NOT call a Factory-specific endpoint — there is
// no "list vendors" endpoint anywhere in this module or the backend
// context doc. It's a thin adapter over the confirmed Business Partner
// list (businessPartnerApi.list, GET /business-partner), mapped down to
// FactoryVendorOption by mapBusinessPartnerToVendorOption. See that
// type's doc comment in ../types/factory-instance.types.ts for the
// Business Partner vs. Supplier caveat this still leaves open.
//
// There is no getAuditorOptions here: the auditor picker goes through the
// confirmed, generic GET /users endpoint (admin/users/useUserSearch,
// wrapped by useFactoryAuditorOptions in useScheduleFactoryAudit.ts)
// rather than a Factory-specific endpoint that was never confirmed to
// exist.

import { ServerAxios } from "../../../../services/ServerAxios";
import { businessPartnerApi } from "../../../admin/business-partners/api/businessPartner.api.ts";
import type { NormalizedBusinessPartnerListingParams } from "../../../admin/business-partners/utils/bp.types.ts";
import { mapBusinessPartnerToVendorOption } from "../utils/factory-vendor.mappers.ts";
import type {
  FactoryAuditInstance,
  FactoryAuditInstanceListItem,
  FactoryVendorOption,
  ScheduleFactoryAuditPayload,
} from "../types/factory-instance.types.ts";

const INSTANCE_BASE_PATH = "/factory-audit/instances";

// The vendor dropdown needs "effectively every active Business Partner",
// not a paged slice — Business Partner has no "list all" endpoint
// variant, only the paginated admin-table one. If the Business Partner
// count ever grows past this in practice, this should become a searchable
// async select over businessPartnerApi.list (same pattern
// useFactoryAuditorOptions already uses for auditors) instead of raising
// this number further.
const VENDOR_OPTIONS_PAGE_SIZE = 500;

interface BackendEnvelope<T> {
  success: boolean;
  data: T;
}

export interface FactoryInstanceApi {
  scheduleAudit: (
    payload: ScheduleFactoryAuditPayload,
  ) => Promise<FactoryAuditInstance>;
  listInstances: () => Promise<FactoryAuditInstanceListItem[]>;
  getVendorOptions: () => Promise<FactoryVendorOption[]>;
}

export const factoryInstanceApi: FactoryInstanceApi = {
  // POST /instances — creates the root INITIAL instance.
  scheduleAudit: async (payload) => {
    const response = await ServerAxios.post<
      BackendEnvelope<FactoryAuditInstance>
    >(INSTANCE_BASE_PATH, payload);
    return response.data.data;
  },

  // GET /instances — list, used by the dashboard. Thin payload by design
  // on the backend (vendor + template only) — see
  // FactoryAuditInstanceListItem's doc comment for what that rules out.
  listInstances: async () => {
    const response =
      await ServerAxios.get<BackendEnvelope<FactoryAuditInstanceListItem[]>>(
        INSTANCE_BASE_PATH,
      );
    return response.data.data;
  },

  getVendorOptions: async () => {
    const params: NormalizedBusinessPartnerListingParams = {
      search: "",
      status: ["Active"],
      zone: [],
      pageIndex: 1,
      pageSize: VENDOR_OPTIONS_PAGE_SIZE,
    };
    const { rows } = await businessPartnerApi.list(params);
    return rows.map(mapBusinessPartnerToVendorOption);
  },
};
