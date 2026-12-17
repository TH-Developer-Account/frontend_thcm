// src/routes/cppRoutes.tsx — mounted in AppRoutes.tsx as  <Route path="/cpp/*" element={<CppRoutes />} />
import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import CppGuard from "../modules/cpp/components/CppGuard";
import FullScreenLoader from "./FullScreenLoader";

const CppListingPage = lazy(() => import("../modules/cpp/pages/CppListingPage"));
const CppRequestCreatePage = lazy(() => import("../modules/cpp/pages/CppRequestCreatePage"));
const CppViewPage = lazy(() => import("../modules/cpp/pages/CppViewPage"));
const CppReportsPage = lazy(() => import("../modules/cpp/pages/CppReportsPage"));
const CppApprovalMatrixPage = lazy(() => import("../modules/cpp/pages/CppApprovalMatrixPage"));

export default function CppRoutes() {
	return (
		<Suspense fallback={<FullScreenLoader />}>
			<Routes>
				<Route
					path="listing"
					element={
						<CppGuard access="viewRequests">
							<CppListingPage />
						</CppGuard>
					}
				/>
				<Route
					path="reports"
					element={
						<CppGuard access="viewRequests">
							<CppReportsPage />
						</CppGuard>
					}
				/>
				<Route
					path="create"
					element={
						<CppGuard access="editRequests">
							<CppRequestCreatePage />
						</CppGuard>
					}
				/>
				{/* Same page: an id loads the draft and saves with PUT. */}
				<Route
					path=":id/edit"
					element={
						<CppGuard access="editRequests">
							<CppRequestCreatePage />
						</CppGuard>
					}
				/>
				<Route
					path=":id/view"
					element={
						<CppGuard access="viewRequests">
							<CppViewPage />
						</CppGuard>
					}
				/>
				<Route
					path="approval-matrix"
					element={
						<CppGuard access="admin">
							<CppApprovalMatrixPage />
						</CppGuard>
					}
				/>
				<Route path="*" element={<Navigate to="/cpp/listing" replace />} />
			</Routes>
		</Suspense>
	);
}
