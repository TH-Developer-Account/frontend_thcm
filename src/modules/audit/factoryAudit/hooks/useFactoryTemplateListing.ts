// modules/audit/factoryAudit/hooks/useFactoryTemplateListing.ts
//
// Loads every factory checklist template in one call — same "everything
// computed in the browser from one list call" principle as
// useFactoryAuditDashboard.ts. No server-side pagination/sort/filter
// params exist on GET /templates beyond processCategory/isActive (see
// factory-template.api.ts), so search and status-tab filtering happen
// client-side over this one result, same as the dashboard's instances
// table already does.

import { useQuery } from "@tanstack/react-query";
import { factoryAuditKeys } from "../utils/factory-audit.queries.ts";
import { factoryTemplateApi } from "../api/factory-template.api.ts";

export function useFactoryAuditTemplates() {
  return useQuery({
    queryKey: factoryAuditKeys.templateList(),
    queryFn: () => factoryTemplateApi.listTemplates(),
  });
}
