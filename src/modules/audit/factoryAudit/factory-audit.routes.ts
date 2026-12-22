// modules/audit/factoryAudit/factory-audit.routes.ts
//
// Route path helpers — mirrors dealer-audit.routes.ts's shape. Scoped to
// the screens that exist today; add a path here alongside whatever
// screen it belongs to, same as the rest of this module.

const FACTORY_AUDIT_BASE_PATH = "/audit/factory";
const TEMPLATE_BASE_PATH = `${FACTORY_AUDIT_BASE_PATH}/templates`;
const INSTANCES_PATH = `${FACTORY_AUDIT_BASE_PATH}/instances`;
const DASHBOARD_PATH = `${FACTORY_AUDIT_BASE_PATH}/dashboard`;
const ASSIGNMENTS_PATH = `${FACTORY_AUDIT_BASE_PATH}/assignments`;

export const FACTORY_AUDIT_ROUTES = {
  root: FACTORY_AUDIT_BASE_PATH,
  dashboard: DASHBOARD_PATH,

  template: {
    root: TEMPLATE_BASE_PATH,
    list: `${TEMPLATE_BASE_PATH}/listing`,
    create: `${TEMPLATE_BASE_PATH}/create`,

    view: (templateId: string) =>
      `${TEMPLATE_BASE_PATH}/${encodeURIComponent(templateId)}`,

    edit: (templateId: string) =>
      `${TEMPLATE_BASE_PATH}/${encodeURIComponent(templateId)}/edit`,
  },

  instances: {
    root: INSTANCES_PATH,
    list: `${INSTANCES_PATH}/listing`,
    schedule: `${INSTANCES_PATH}/schedule`,

    detail: (instanceId: string) =>
      `${INSTANCES_PATH}/${encodeURIComponent(instanceId)}`,
  },

  // ── Auditor "My Assignments" worklist ──
  assignments: {
    root: ASSIGNMENTS_PATH,
    list: `${ASSIGNMENTS_PATH}/mine`,

    checklist: (assignmentId: string) =>
      `${ASSIGNMENTS_PATH}/${encodeURIComponent(assignmentId)}`,

    item: (assignmentId: string, checkpointId: string) =>
      `${ASSIGNMENTS_PATH}/${encodeURIComponent(assignmentId)}/checkpoints/${encodeURIComponent(checkpointId)}`,
  },
} as const;
