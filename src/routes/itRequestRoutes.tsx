import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";

import FullScreenLoader from "./FullScreenLoader";

const ItRequestDashboardPage = lazy(
	() => import("../modules/itRequests/pages/ItRequestDashboardPage"),
);
const ErpRequestPage = lazy(
	() => import("../modules/itRequests/pages/ErpRequestPage"),
);
const ImacRequestPage = lazy(
	() => import("../modules/itRequests/pages/ImacRequestPage"),
);
const ItRequestFormPage = lazy(
	() => import("../modules/itRequests/pages/ItRequestFormPage"),
);

export default function ItRequestRoutes() {
	return (
		<Suspense fallback={<FullScreenLoader />}>
			<Routes>
				<Route index element={<ItRequestDashboardPage />} />
				<Route path="imac/create" element={<ImacRequestPage />} />
				<Route path="erp/create" element={<ErpRequestPage />} />
				{/* The Non ERP form is still a placeholder. */}
				<Route path=":requestType/create" element={<ItRequestFormPage />} />
			</Routes>
		</Suspense>
	);
}
