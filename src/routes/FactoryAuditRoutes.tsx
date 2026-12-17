// routes/FactoryAuditRoutes.tsx
//
// Top-level route registration — mirrors DealerAuditRoutes.tsx. Scoped to
// the screens built so far; add a <Route> here alongside whatever screen
// is built next (instance detail, scoring, approvals, …).

import { Route, Routes } from "react-router-dom";

import FactoryAuditGuard from "../modules/audit/factoryAudit/pages/FactoryAuditGuard.tsx";
import CreateFactoryTemplatePage from "../modules/audit/factoryAudit/pages/CreateFactoryTemplatePage.tsx";
import FactoryAuditDashboardPage from "../modules/audit/factoryAudit/pages/FactoryAuditDashboardPage.tsx";
import FactoryAuditListPage from "../modules/audit/factoryAudit/pages/FactoryAuditListPage.tsx";
import FactoryChecklistTemplateViewPage from "../modules/audit/factoryAudit/pages/FactoryChecklistTemplateViewPage.tsx";
import FactoryTemplateListPage from "../modules/audit/factoryAudit/pages/FactoryTemplateListPage.tsx";
import ScheduleFactoryAuditPage from "../modules/audit/factoryAudit/pages/ScheduleFactoryAuditPage.tsx";

const toRelativePath = (fullPath: string, basePath: string): string =>
  fullPath.startsWith(basePath)
    ? fullPath.slice(basePath.length + 1)
    : fullPath;

const BASE_PATH = "/audit/factory";

const guarded = (node: React.ReactNode) => (
  <FactoryAuditGuard require={["canManageTemplates", "canScheduleAudits"]}>
    {node}
  </FactoryAuditGuard>
);

export default function FactoryAuditRoutes() {
  return (
    <Routes>
      <Route
        path={toRelativePath(`${BASE_PATH}/dashboard`, BASE_PATH)}
        element={guarded(<FactoryAuditDashboardPage />)}
      />
      <Route
        path={toRelativePath(`${BASE_PATH}/templates/listing`, BASE_PATH)}
        element={guarded(<FactoryTemplateListPage />)}
      />
      <Route
        path={toRelativePath(`${BASE_PATH}/templates/create`, BASE_PATH)}
        element={guarded(<CreateFactoryTemplatePage />)}
      />
      <Route
        path={toRelativePath(`${BASE_PATH}/templates/:templateId`, BASE_PATH)}
        element={guarded(<FactoryChecklistTemplateViewPage />)}
      />
      <Route
        path={toRelativePath(
          `${BASE_PATH}/templates/:templateId/edit`,
          BASE_PATH,
        )}
        element={guarded(<CreateFactoryTemplatePage />)}
      />
      <Route
        path={toRelativePath(`${BASE_PATH}/instances/listing`, BASE_PATH)}
        element={guarded(<FactoryAuditListPage />)}
      />
      <Route
        path={toRelativePath(`${BASE_PATH}/instances/schedule`, BASE_PATH)}
        element={guarded(<ScheduleFactoryAuditPage />)}
      />
    </Routes>
  );
}
