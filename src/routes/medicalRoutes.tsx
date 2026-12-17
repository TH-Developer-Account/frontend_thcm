import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import FullScreenLoader from "./FullScreenLoader";
import EnrollmentGuard from "../modules/medicalReimbursment/components/EnrollmentGuard";
import MedicalClaimInitiationForm from "../modules/medicalReimbursment/components/MedicalClaimInitiationForm";

const ReimbursementPage = lazy(
	() => import("../modules/medicalReimbursment/pages/ReimbursementPage"),
);
const MedicalClaimListingPage = lazy(
	() => import("../modules/medicalReimbursment/pages/MedicalClaimListingPage"),
);
const MedicalEnrollmentPage = lazy(
	() => import("../modules/medicalReimbursment/pages/MedicalEnrollmentPage"),
);
const EnrollmentAddPage = lazy(
	() => import("../modules/medicalReimbursment/pages/EnrollmentAddPage"),
);
const EscalationTeamPage = lazy(
	() => import("../modules/medicalReimbursment/pages/EscalationTeamPage"),
);
const MedicalClaimInitiationPage = lazy(
	() =>
		import("../modules/medicalReimbursment/pages/MedicalClaimInitiationPage"),
);

export default function MedicalRoutes() {
	return (
		<Suspense fallback={<FullScreenLoader />}>
			<Routes>
				<Route path="listing" element={<MedicalClaimListingPage />} />

				{/* Medical Claim administrators (the page checks it too). */}
				<Route path="escalation-team" element={<EscalationTeamPage />} />

				<Route path="initiate" element={<MedicalClaimInitiationPage />} />

				<Route
					path="enrollment"
					element={
						<EnrollmentGuard>
							<MedicalEnrollmentPage />
						</EnrollmentGuard>
					}
				/>
				<Route
					path="enrollment/add"
					element={
						<EnrollmentGuard>
							<EnrollmentAddPage />
						</EnrollmentGuard>
					}
				/>

				{/* Initiation list = the "Awaiting employee" tab of the listing. */}
				<Route
					path="initiation/listing"
					element={<Navigate to="/medi-claim/listing?tab=initiation" replace />}
				/>

				<Route path="initiate" element={<MedicalClaimInitiationPage />} />

				<Route
					path="initiation/:initiationId"
					element={<MedicalClaimInitiationForm />}
				/>

				{/* <Route
					path="initiation/:initiationId/view"
					element={<MedicalClaimInitiationPage mode="view" />}
				/>
				<Route
					path="initiation/:initiationId"
					element={<MedicalClaimInitiationPage mode="view" />}
				/> */}

				<Route path=":id/view" element={<ReimbursementPage />} />

				<Route
					path="*"
					element={<Navigate to="/medi-claim/listing" replace />}
				/>
			</Routes>
		</Suspense>
	);
}
