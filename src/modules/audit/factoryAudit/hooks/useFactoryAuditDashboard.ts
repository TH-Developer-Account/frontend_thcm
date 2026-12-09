// modules/audit/factoryAudit/hooks/useFactoryAuditDashboard.ts
//
// Data for the Factory Audit dashboard. Kept out of
// useScheduleFactoryAudit.ts on purpose (single responsibility): that file
// owns the Schedule Audit screen's own form state and mutation; this one
// owns reading back what's already been scheduled, for the dashboard to
// compute its own stats and list from. Confirmed against
// GET /factory-audit/instances — see factory-instance.api.ts#listInstances.

import { useQuery } from "@tanstack/react-query";

import { factoryAuditKeys } from "../utils/factory-audit.queries.ts";
import { factoryInstanceApi } from "../api/factory-instance.api.ts";

export function useFactoryAuditInstances() {
  return useQuery({
    queryKey: factoryAuditKeys.instances(),
    queryFn: () => factoryInstanceApi.listInstances(),
  });
}
