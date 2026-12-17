// modules/audit/factoryAudit/factory-audit.routes.ts
//
// Route path helpers — mirrors dealer-audit.routes.ts's shape. Scoped to
// the screens that exist today; add a path here alongside whatever
// screen it belongs to, same as the rest of this module.

const FACTORY_AUDIT_BASE_PATH = "/audit/factory";
const TEMPLATE_BASE_PATH = `${FACTORY_AUDIT_BASE_PATH}/templates`;
const INSTANCES_PATH = `${FACTORY_AUDIT_BASE_PATH}/instances`;
const DASHBOARD_PATH = `${FACTORY_AUDIT_BASE_PATH}/dashboard`;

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
  },
} as const;
