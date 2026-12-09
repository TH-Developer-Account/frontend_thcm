// modules/audit/factoryAudit/hooks/useFactoryAuditDashboard.ts
//
// Data for the Factory Audit dashboard. Kept out of
// useScheduleFactoryAudit.ts on purpose (single responsibility): that file
// owns the Schedule Audit screen's own form state and mutation; this one
// owns reading back what's already been scheduled, for the dashboard to
// compute its own stats and list from. Confirmed against
// GET /factory-audit/instances — see factory-instance.api.ts#listInstances.
//
// TEMP: serves MOCK_FACTORY_AUDIT_INSTANCES instead of the real endpoint
// while FACTORY_AUDIT_USE_MOCK_DATA is on (see factory-audit.mock-data.ts)
// — flip that one flag off once there's real scheduled-audit data to test
// against instead.

import { useQuery } from "@tanstack/react-query";

import { factoryAuditKeys } from "../utils/factory-audit.queries.ts";
import { factoryInstanceApi } from "../api/factory-instance.api.ts";
import {
  FACTORY_AUDIT_USE_MOCK_DATA,
  MOCK_FACTORY_AUDIT_INSTANCES,
} from "../utils/factory-audit.mock-data.ts";

export function useFactoryAuditInstances() {
  return useQuery({
    queryKey: factoryAuditKeys.instances(),
    queryFn: () =>
      FACTORY_AUDIT_USE_MOCK_DATA
        ? Promise.resolve(MOCK_FACTORY_AUDIT_INSTANCES)
        : factoryInstanceApi.listInstances(),
  });
}
