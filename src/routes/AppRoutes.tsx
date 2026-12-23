// AppRoutes.tsx
import { Suspense, lazy, type ReactNode } from "react";
import { Route, Routes } from "react-router-dom";

import { SessionTimeoutProvider } from "../context/SessionTimeOut/SessionTimeoutProvider";

import HomeLayout from "../layout/HomeLayout";
import MainContentWrapper from "../layout/MainContentWrapper";

import ProtectedRoute from "./ProtectedRoute";
import FullScreenLoader from "./FullScreenLoader";

/* Each module's routes load only when that module is opened. */
const AdminRoutes = lazy(() => import("./adminRoutes"));
const CppRoutes = lazy(() => import("./cppRoutes"));
const DealerAuditRoutes = lazy(() => import("./DealerAuditRoutes"));
const HandoutsRoutes = lazy(() => import("./handoutsRoutes"));
const MarketingRoutes = lazy(() => import("./marketingRoutes"));
const MedicalRoutes = lazy(() => import("./medicalRoutes"));
const VendorRoutes = lazy(() => import("./VendorRoutes"));
const WorkflowRoutes = lazy(() => import("./workflowRoutes"));
const GuestRoutesWrapper = lazy(() =>
  import("./guestRoutes").then((m) => ({ default: m.GuestRoutesWrapper })),
);
const MachineTelemetryRoutes = lazy(() => import("./machineTelemetryRoutes"));

const ForbiddenPage = lazy(() => import("../Forbidden"));
const HomeScreen = lazy(() => import("../containers/HomeScreen"));
const MyProfilePage = lazy(
  () => import("../modules/settings/UserProfile/UserProfile"),
);
const ForgotPasswordPage = lazy(() =>
  import("../containers/Login/pages/ForgotPasswordPage").then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const LoginPage = lazy(() => import("../containers/Login/pages/LoginPage"));
const ResetPasswordPage = lazy(() =>
  import("../containers/Login/pages/ResestPasswordPage").then((m) => ({
    default: m.ResetPasswordPage,
  })),
);
const ReimbursementClaimPublicPage = lazy(
  () =>
    import("../modules/medicalReimbursment/pages/ReimbursmentClaimPublicPage"),
);
const VendorOnboardingPublicPage = lazy(
  () => import("../modules/vendorOnboarding/pages/VendorOnboardingPublicPage"),
);
const DesignSystemPlayground = import.meta.env.DEV
  ? lazy(() => import("../dev/DesignSystemPlayground"))
  : null;

/* Own Suspense, so the layout stays on screen while a module loads. */
const loadModule = (element: ReactNode) => (
  <Suspense fallback={<FullScreenLoader />}>{element}</Suspense>
);

const AuthenticatedRoutes = () => {
  return (
    <SessionTimeoutProvider>
      <Routes>
        <Route element={<HomeLayout />}>
          <Route
            index
            element={
              <ProtectedRoute>
                <HomeScreen />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route element={<MainContentWrapper />}>
          {/* Any signed-in user can open their own profile, so it lives
					    outside /admin and is guarded like the home page. */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <MyProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/marketing/*"
            element={loadModule(<MarketingRoutes />)}
          />
          <Route path="/admin/*" element={loadModule(<AdminRoutes />)} />
          <Route
            path="/vendor-onboarding/*"
            element={loadModule(<VendorRoutes />)}
          />
          <Route path="/workflow/*" element={loadModule(<WorkflowRoutes />)} />
          <Route path="/medi-claim/*" element={loadModule(<MedicalRoutes />)} />
          <Route path="/cpp/*" element={loadModule(<CppRoutes />)} />
          <Route path="/handouts/*" element={loadModule(<HandoutsRoutes />)} />
          <Route
            path="/machine-telemetry/*"
            element={loadModule(<MachineTelemetryRoutes />)}
          />
          {DesignSystemPlayground ? (
            <Route
              path="/dev/design-system"
              element={<DesignSystemPlayground />}
            />
          ) : null}
          <Route
            path="/audit/dealer/*"
            element={loadModule(<DealerAuditRoutes />)}
          />
        </Route>
      </Routes>
    </SessionTimeoutProvider>
  );
};

export default function AppRoutes() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />

        <Route path="/forbidden" element={<ForbiddenPage />} />

        <Route path="/guest/*" element={<GuestRoutesWrapper />} />
        <Route path="/vendor-form/invalid-link" element={<ForbiddenPage />} />

        <Route
          path="/vendor-form/:token"
          element={<VendorOnboardingPublicPage />}
        />

        <Route path="/vendor-form" element={<VendorOnboardingPublicPage />} />

        <Route
          path="/medical-claim-form/:token"
          element={<ReimbursementClaimPublicPage />}
        />

        <Route path="/*" element={<AuthenticatedRoutes />} />
      </Routes>
    </Suspense>
  );
}
