// modules/audit/dealerAudit/pages/GeoCaptureTestPage.tsx
//
// Test bench for geo-tagged evidence: location only, and live photo + location.
// Nothing is uploaded or stored; everything is cleared on refresh.

import { useEffect, useRef, useState } from "react";

import Button from "../../../../components/common/Button";
import Card from "../../../../components/common/Card";
import { PageHeader } from "../../../../components/ui/PageHeader";
import {
	EvidenceCaptureField,
	getCurrentPosition,
} from "../../shared/checklist/EvidenceCaptureField";
import type {
	GeoCoordinates,
	LivePhotoValue,
} from "../../shared/checklist/evidence.types";
import GeoLocationLink from "../../shared/checklist/GeoLocationLink";

const MAX_PHOTOS = 4;

function LocationDetails({ location }: { location: GeoCoordinates }) {
	return (
		<div className="space-y-1">
			<GeoLocationLink location={location} />
			<dl className="grid grid-cols-[auto_1fr] gap-x-3 text-xs tabular-nums text-fg-secondary">
				<dt>Latitude</dt>
				<dd>{location.latitude}</dd>
				<dt>Longitude</dt>
				<dd>{location.longitude}</dd>
				<dt>Accuracy</dt>
				<dd>
					{location.accuracy === undefined
						? "Not available"
						: `± ${Math.round(location.accuracy)} m`}
				</dd>
			</dl>
		</div>
	);
}

export default function GeoCaptureTestPage() {
	const [location, setLocation] = useState<GeoCoordinates | null>(null);
	const [locationError, setLocationError] = useState<string | null>(null);
	const [isLocating, setIsLocating] = useState(false);
	const [photos, setPhotos] = useState<LivePhotoValue[]>([]);

	// Release preview URLs when leaving the page.
	const photosRef = useRef(photos);
	photosRef.current = photos;
	useEffect(
		() => () => {
			photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url));
		},
		[],
	);

	const handleGetLocation = async () => {
		setIsLocating(true);
		setLocationError(null);
		setLocation(null);
		try {
			setLocation(await getCurrentPosition());
		} catch (error) {
			setLocationError(
				error instanceof Error ? error.message : "Could not get location.",
			);
		} finally {
			setIsLocating(false);
		}
	};

	const handleRemove = (photoId: string) => {
		const target = photos.find((photo) => photo.id === photoId);
		if (target) URL.revokeObjectURL(target.url);
		setPhotos((current) => current.filter((photo) => photo.id !== photoId));
	};

	return (
		<div className="mx-auto w-full max-w-3xl space-y-4 p-4">
			<PageHeader
				headerText="Geo capture test"
				subtitleText="Check location, live photo capture and Google Maps links. Nothing is uploaded."
			/>

			{!window.isSecureContext ? (
				<p className="form-error-text" role="alert">
					This page is not on HTTPS or localhost, so location and capture will
					not work.
				</p>
			) : null}

			<Card title="1. Location only">
				<div className="space-y-3">
					<Button
						text={location ? "Refresh location" : "Get location"}
						loading={isLocating}
						onClick={handleGetLocation}
					/>
					{locationError ? (
						<p className="form-error-text" role="alert">
							{locationError}
						</p>
					) : null}
					{location ? <LocationDetails location={location} /> : null}
				</div>
			</Card>

			<Card title="2. Live photo with location">
				<div className="space-y-4">
					<p className="text-xs text-fg-secondary">
						Photos show as queued because this page never uploads them.
					</p>
					<EvidenceCaptureField
						value={photos}
						minFiles={0}
						maxFiles={MAX_PHOTOS}
						onCapture={(photo) => setPhotos((current) => [photo, ...current])}
						onRetry={() => undefined}
						onRemove={handleRemove}
					/>
					{photos.length > 0 ? (
						<ul className="divide-y divide-line">
							{photos.map((photo) => (
								<li key={photo.id} className="flex gap-3 py-3">
									<img
										src={photo.url}
										alt={photo.name}
										className="size-16 shrink-0 rounded-md object-cover"
									/>
									<div className="min-w-0 space-y-1">
										<p className="break-all text-xs font-semibold">
											{photo.name} · {photo.sizeLabel}
										</p>
										{photo.location ? (
											<LocationDetails location={photo.location} />
										) : null}
									</div>
								</li>
							))}
						</ul>
					) : null}
				</div>
			</Card>
		</div>
	);
}
