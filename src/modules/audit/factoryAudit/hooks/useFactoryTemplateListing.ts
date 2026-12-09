// modules/audit/factoryAudit/hooks/useFactoryTemplateListing.ts
//
// Loads every factory checklist template in one call — same "everything
// computed in the browser from one list call" principle as
// useFactoryAuditDashboard.ts. No server-side pagination/sort/filter
// params exist on GET /templates beyond processCategory/isActive (see
// factory-template.api.ts), so search and status-tab filtering happen
// client-side over this one result, same as the dashboard's instances
// table already does.
//
// TEMP: serves MOCK_FACTORY_TEMPLATES instead of the real endpoint while
// FACTORY_AUDIT_USE_MOCK_DATA is on (see factory-audit.mock-data.ts) —
// flip that one flag off once there's real template data to test against
// instead.

import { useQuery } from "@tanstack/react-query";
import { factoryAuditKeys } from "../utils/factory-audit.queries.ts";
import { factoryTemplateApi } from "../api/factory-template.api.ts";
import {
  FACTORY_AUDIT_USE_MOCK_DATA,
  MOCK_FACTORY_TEMPLATES,
} from "../utils/factory-audit.mock-data.ts";

export function useFactoryAuditTemplates() {
  return useQuery({
    queryKey: factoryAuditKeys.templateList(),
    queryFn: () =>
      FACTORY_AUDIT_USE_MOCK_DATA
        ? Promise.resolve(MOCK_FACTORY_TEMPLATES)
        : factoryTemplateApi.listTemplates(),
  });
}
