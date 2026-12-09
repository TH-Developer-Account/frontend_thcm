// modules/audit/factoryAudit/hooks/useFactoryAuditAccess.ts
//
// Bridges the app's {app, module, action} permission grants onto Factory
// Audit's role model. Deliberately simpler than Dealer's
// useDealerAuditAccess: Factory's RBAC is a flat, two-layer system
// (module grant + row-level ownership check — confirmed in
// factory-audit-fe-context.md §9 and factoryAudit.routes.ts's authorize()
// calls), with no legacy userRole/designation mapping to replicate.
// FACTORY_AUDIT_ADMIN is the only module either live screen needs.

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../../../context/Auth/useAuth";
import {
  getFactoryAuditPermissions,
  type FactoryAuditPermissions,
} from "../utils/factory-audit.permissions";

const APP_KEY = "FACTORY_AUDIT";
const MODULE_ADMIN = "FACTORY_AUDIT_ADMIN";

/** How long a missing grant is treated as "still loading" after sign-in. */
const GRANTS_GRACE_MS = 8000;

export interface FactoryAuditSession {
  isAdmin: boolean;
  /** true while the session is still being restored — do not deny yet. */
  isLoading: boolean;
  permissions: FactoryAuditPermissions;
}

export function useFactoryAuditSession(): FactoryAuditSession {
  const {
    user,
    isLoading,
    can,
    canManageApp,
    permissions: grants,
    administeredApps,
    isSuperAdmin,
  } = useAuth();

  const isAdmin = canManageApp(APP_KEY) || can("write", APP_KEY, MODULE_ADMIN);

  const permissions = useMemo(
    () => getFactoryAuditPermissions(isAdmin),
    [isAdmin],
  );

  // Right after login the user is known before their grants arrive, so
  // isAdmin is briefly false. While the user has no grants at all, keep
  // waiting (up to a limit) instead of showing "access restricted"; once
  // grants exist and still give no admin access, they really have none.
  const grantsPending =
    !isSuperAdmin && grants.length === 0 && administeredApps.length === 0;
  const [hasWaited, setHasWaited] = useState(false);
  useEffect(() => {
    if (isAdmin || !grantsPending) {
      setHasWaited(false);
      return;
    }
    const timer = window.setTimeout(() => setHasWaited(true), GRANTS_GRACE_MS);
    return () => window.clearTimeout(timer);
  }, [isAdmin, grantsPending]);

  return {
    isAdmin,
    isLoading: isLoading || !user || (!isAdmin && grantsPending && !hasWaited),
    permissions,
  };
}

/** Permission flags only — keeps the signature pages rely on. */
export function useFactoryAuditAccess(): FactoryAuditPermissions {
  return useFactoryAuditSession().permissions;
}
