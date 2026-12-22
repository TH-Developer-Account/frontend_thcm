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
import MyFactoryAuditsPage from "../modules/audit/factoryAudit/pages/MyFactoryAuditsPage.tsx";
import FactoryAuditChecklistPage from "../modules/audit/factoryAudit/pages/FactoryAuditChecklistPage.tsx";
import FactoryAuditChecklistItemPage from "../modules/audit/factoryAudit/pages/FactoryAuditChecklistItemPage.tsx";
import FactoryAuditInstanceDetailPage from "../modules/audit/factoryAudit/pages/FactoryAuditInstanceDetailPage.tsx";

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

// Auditor's own worklist — a distinct permission from the admin screens
// above (canTakeAssignments, not canManageTemplates/canScheduleAudits).
const guardedAuditor = (node: React.ReactNode) => (
  <FactoryAuditGuard require="canTakeAssignments">{node}</FactoryAuditGuard>
);

// Instance detail (Reviewer surface): viewable by canReview OR
// canManageTemplates (admins can see progress/results read-only), while
// the page itself further restricts finalize/flag/submit actions to
// canReview alone — see FactoryAuditInstanceDetailPage.tsx. FactoryAuditGuard's
// `require` array uses OR (any-match) semantics (confirmed against its own
// source), so this correctly admits either permission.
const guardedReviewer = (node: React.ReactNode) => (
  <FactoryAuditGuard require={["canReview", "canManageTemplates"]}>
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
      <Route
        path={toRelativePath(`${BASE_PATH}/instances/:instanceId`, BASE_PATH)}
        element={guardedReviewer(<FactoryAuditInstanceDetailPage />)}
      />
      <Route
        path={toRelativePath(`${BASE_PATH}/assignments/mine`, BASE_PATH)}
        element={guardedAuditor(<MyFactoryAuditsPage />)}
      />
      <Route
        path={toRelativePath(
          `${BASE_PATH}/assignments/:assignmentId`,
          BASE_PATH,
        )}
        element={guardedAuditor(<FactoryAuditChecklistPage />)}
      />
      <Route
        path={toRelativePath(
          `${BASE_PATH}/assignments/:assignmentId/checkpoints/:checkpointId`,
          BASE_PATH,
        )}
        element={guardedAuditor(<FactoryAuditChecklistItemPage />)}
      />
    </Routes>
  );
}
