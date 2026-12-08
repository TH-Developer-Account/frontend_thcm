import { Navigate, useParams } from "react-router-dom";

import { PageHeader } from "../../../components/ui/PageHeader";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import {
	IT_REQUEST_BASE_PATH,
	getTileBySlug,
} from "../utils/itRequest.constants";
import "../itRequests.css";

// Placeholder until each form is designed. Keeps the dashboard tiles
// navigable and the breadcrumbs in place.
const ItRequestFormPage = () => {
	const { requestType } = useParams();
	const tile = getTileBySlug(requestType);

	if (!tile) return <Navigate to={IT_REQUEST_BASE_PATH} replace />;

	return (
		<PageSectionLayout className="it-requests">
			<PageHeader
				headerText={`${tile.title}: ${tile.formCode}`}
				subtitleText={tile.description}
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: `${tile.title} breadcrumb`,
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "IT Requests", href: IT_REQUEST_BASE_PATH },
						{ label: tile.title },
					],
					separator: "›",
				}}
			/>
			<p className="it-request-placeholder">This form is coming next.</p>
		</PageSectionLayout>
	);
};

export default ItRequestFormPage;
