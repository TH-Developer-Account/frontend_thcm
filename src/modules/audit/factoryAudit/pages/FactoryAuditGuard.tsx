// modules/audit/factoryAudit/pages/FactoryAuditGuard.tsx
//
// Role-level gate — mirrors DealerAuditGuard. Waits for the session before
// deciding, so a refresh never flashes "access restricted". The backend
// still enforces access per request; this only improves usability.

import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { factoryAuditContent as content } from "../content/factory-audit.content.ts";
import type { FactoryAuditPermissions } from "../utils/factory-audit.permissions.ts";
import { useFactoryAuditSession } from "../hooks/useFactoryAuditAccess.ts";

const text = content.ui.guard;

type Props = {
  /** Permission key(s) required to render children. ANY match passes. */
  require: keyof FactoryAuditPermissions | Array<keyof FactoryAuditPermissions>;
  children: ReactNode;
  redirectTo?: string;
};

export default function FactoryAuditGuard({
  require,
  children,
  redirectTo,
}: Props) {
  const { permissions, isLoading } = useFactoryAuditSession();
  const location = useLocation();
  const required = Array.isArray(require) ? require : [require];
  const allowed = required.some((key) => permissions[key]);

  if (isLoading) {
    return (
      <div
        className="mx-auto max-w-md px-4 py-16 text-center text-sm text-slate-600"
        role="status"
      >
        {text.loading}
      </div>
    );
  }

  if (!allowed) {
    if (redirectTo) {
      return <Navigate to={redirectTo} replace state={{ from: location }} />;
    }
    return (
      <div
        className="mx-auto flex max-w-md flex-col items-center gap-2 px-4 py-16 text-center"
        role="alert"
      >
        <h2 className="text-base font-semibold text-slate-900">
          {text.deniedTitle}
        </h2>
        <p className="text-sm text-slate-600">{text.deniedDescription}</p>
      </div>
    );
  }

  return <>{children}</>;
}
