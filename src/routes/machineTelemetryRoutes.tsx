// routes/machineTelemetryRoutes.tsx
//
// Same shape as routes/handoutsRoutes.tsx — a standalone module's own
// flat route tree, mounted at "/machine-telemetry/*" in AppRoutes.tsx.
import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import FullScreenLoader from "./FullScreenLoader";

const FleetMapPage = lazy(
  () => import("../modules/machine-telemetry/pages/FleetMapPage"),
);
const UtilizationPage = lazy(
  () => import("../modules/machine-telemetry/pages/UtilizationPage"),
);
const DataHealthPage = lazy(
  () => import("../modules/machine-telemetry/pages/DataHealthPage"),
);
const MachineDetailPage = lazy(
  () => import("../modules/machine-telemetry/pages/MachineDetailPage"),
);
const BusinessPartnerAnalyticsPage = lazy(
  () =>
    import("../modules/machine-telemetry/pages/BusinessPartnerAnalyticsPage"),
);

const MachineTelemetryRoutes = () => {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
        <Route index element={<Navigate to="business-partner" replace />} />
        <Route path="fleet-map" element={<FleetMapPage />} />
        <Route path="utilization" element={<UtilizationPage />} />
        <Route path="data-health" element={<DataHealthPage />} />
        <Route
          path="machines/:machineSerialNumber"
          element={<MachineDetailPage />}
        />
        <Route
          path="business-partner"
          element={<BusinessPartnerAnalyticsPage />}
        />
      </Routes>
    </Suspense>
  );
};

export default MachineTelemetryRoutes;
