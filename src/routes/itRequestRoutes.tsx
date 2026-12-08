import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";

import FullScreenLoader from "./FullScreenLoader";

const ItRequestDashboardPage = lazy(
	() => import("../modules/itRequests/pages/ItRequestDashboardPage"),
);
const ItRequestFormPage = lazy(
	() => import("../modules/itRequests/pages/ItRequestFormPage"),
);

export default function ItRequestRoutes() {
	return (
		<Suspense fallback={<FullScreenLoader />}>
			<Routes>
				<Route index element={<ItRequestDashboardPage />} />
				<Route path=":requestType/create" element={<ItRequestFormPage />} />
			</Routes>
		</Suspense>
	);
}
