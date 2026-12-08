import { PageHeader } from "../../../components/ui/PageHeader";
import PageSectionLayout from "../../../layout/PageSectionLayout";
import RequestTypeTile from "../components/RequestTypeTile";
import { IT_REQUEST_TILES } from "../utils/itRequest.constants";
import "../itRequests.css";

const ItRequestDashboardPage = () => {
	return (
		<PageSectionLayout className="it-requests">
			<PageHeader
				headerText="IT Requests"
				subtitleText="Choose the type of request you want to raise. You can raise it for yourself or on behalf of someone else."
				navigation={{
					variant: "breadcrumbs",
					ariaLabel: "IT requests breadcrumb",
					breadcrumbs: [
						{ label: "Home Screen", href: "/" },
						{ label: "IT Requests" },
					],
					separator: "›",
				}}
			/>

			<section className="it-request-grid" aria-label="IT request types">
				{IT_REQUEST_TILES.map((tile) => (
					<RequestTypeTile key={tile.category} tile={tile} />
				))}
			</section>
		</PageSectionLayout>
	);
};

export default ItRequestDashboardPage;
