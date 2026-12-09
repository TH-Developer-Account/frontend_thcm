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
// getVendorOptions IS a guess, flagged as such: no "list vendors" endpoint
// has been confirmed anywhere in this module or the backend context doc
// (Dealer Audit's own equivalent dropdown — dealerAuditKeys.dealerOptions —
// shows the app has solved this before, but that endpoint hasn't been read
// either). Do not ship ScheduleFactoryAuditPage against this path without
// confirming the real contract first.
//
// There is no getAuditorOptions here: the auditor picker now goes through
// the confirmed, generic GET /users endpoint (admin/users/useUserSearch,
// wrapped by useFactoryAuditorOptions in useScheduleFactoryAudit.ts) rather
// than a Factory-specific endpoint that was never confirmed to exist.

import { ServerAxios } from "../../../../services/ServerAxios";
import type {
  FactoryAuditInstance,
  FactoryAuditInstanceListItem,
  FactoryVendorOption,
  ScheduleFactoryAuditPayload,
} from "../types/factory-instance.types.ts";

const INSTANCE_BASE_PATH = "/factory-audit/instances";

interface BackendEnvelope<T> {
  success: boolean;
  data: T;
}

export interface FactoryInstanceApi {
  scheduleAudit: (
    payload: ScheduleFactoryAuditPayload,
  ) => Promise<FactoryAuditInstance>;
  listInstances: () => Promise<FactoryAuditInstanceListItem[]>;
  /** @unconfirmed — see file header. */
  getVendorOptions: (signal?: AbortSignal) => Promise<FactoryVendorOption[]>;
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

  getVendorOptions: async (signal) => {
    const response = await ServerAxios.get<
      BackendEnvelope<FactoryVendorOption[]>
    >("/vendors", { params: { isActive: true }, signal });
    return response.data.data;
  },
};
