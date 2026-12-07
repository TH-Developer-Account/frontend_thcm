// Public surface of the Dealer Audit module. Pages are NOT re-exported here
// so routes can lazy-load them; import them via React.lazy(() => import(...)).

export { useDealerAuditSidebar } from "./dealerAudit.sidebar.tsx";
export { DEALER_AUDIT_ROUTES } from "./dealer-audit.routes.ts";
export { dealerAuditKeys } from "./utils/dealer-audit.queries.ts";
export {
	getDealerAuditPermissions,
	resolveAuditPermissions,
	getAssessmentMode,
} from "./utils/dealer-audit.permissions.ts";
export type { DealerAuditPermissions } from "./utils/dealer-audit.permissions.ts";
export {
	ALLOWED_AUDIT_TRANSITIONS,
	canTransitionAuditStatus,
	getAuditStatusLabel,
} from "./utils/dealer-audit.status.ts";
export type {
	DealerAudit,
	DealerAuditRole,
	DealerAuditStatus,
} from "./types/dealer-audit.types.ts";
