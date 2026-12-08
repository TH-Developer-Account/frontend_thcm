import { ArrowRight, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";

import {
	IT_REQUEST_BASE_PATH,
	type ItRequestTile,
} from "../utils/itRequest.constants";

type RequestTypeTileProps = {
	tile: ItRequestTile;
	disabled?: boolean;
};

// Same pattern as the home-screen module card: an <article> with one button
// whose ::after covers the card, so the whole tile is clickable while
// keyboard users get a single Tab stop per request type.
const RequestTypeTile = ({ tile, disabled = false }: RequestTypeTileProps) => {
	const navigate = useNavigate();
	const Icon = tile.icon;

	return (
		<article className="it-request-tile">
			<div className="it-request-tile-top">
				<span className="it-request-tile-icon" aria-hidden="true">
					<Icon size={22} strokeWidth={1.8} />
				</span>
				<span className="it-request-tile-code">{tile.formCode}</span>
			</div>

			<h2 className="it-request-tile-title">{tile.title}</h2>
			<p className="it-request-tile-description">{tile.description}</p>

			<ul className="it-request-tile-list">
				{tile.highlights.map((item) => (
					<li key={item}>
						<Check size={14} aria-hidden="true" />
						<span>{item}</span>
					</li>
				))}
			</ul>

			<button
				type="button"
				className="it-request-tile-cta"
				disabled={disabled}
				onClick={() => navigate(`${IT_REQUEST_BASE_PATH}/${tile.slug}/create`)}
			>
				New Request
				<span className="sr-only">
					: {tile.title} ({tile.formCode})
				</span>
				<ArrowRight aria-hidden="true" />
			</button>
		</article>
	);
};

export default RequestTypeTile;
