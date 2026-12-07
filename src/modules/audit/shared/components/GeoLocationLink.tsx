// modules/audit/shared/checklist/GeoLocationLink.tsx
//
// Evidence coordinates as a tappable Google Maps link plus a one-tap copy of
// "lat, lng". Used by evidence capture, reviewer evidence views and reports,
// so every screen shows location the same way.

import { Check, Copy, ExternalLink, MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { auditExecutionContent as content } from "../execution/audit-execution.content.ts";
import type { GeoCoordinates } from "./EvidenceCaptureField";

const text = content.evidence;

export const formatCoordinates = (
	location: Pick<GeoCoordinates, "latitude" | "longitude">,
): string =>
	`${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`;

/** Google Maps search URL that drops a pin on the exact point. */
export const buildGoogleMapsUrl = (
	location: Pick<GeoCoordinates, "latitude" | "longitude">,
): string =>
	`https://www.google.com/maps?q=${encodeURIComponent(
		`${location.latitude},${location.longitude}`,
	)}`;

async function copyToClipboard(value: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(value);
		return true;
	} catch {
		// Older WebViews / non-secure contexts: fall back to a hidden textarea.
		const area = document.createElement("textarea");
		area.value = value;
		area.setAttribute("readonly", "");
		area.style.position = "fixed";
		area.style.opacity = "0";
		document.body.appendChild(area);
		area.select();
		const ok = document.execCommand("copy");
		document.body.removeChild(area);
		return ok;
	}
}

interface GeoLocationLinkProps {
	location: GeoCoordinates;
	/** Show the capture date/time after the coordinates. */
	showTime?: boolean;
}

export default function GeoLocationLink({
	location,
	showTime = true,
}: GeoLocationLinkProps) {
	const [copied, setCopied] = useState(false);
	const timerRef = useRef<number | null>(null);
	const coordinates = formatCoordinates(location);

	useEffect(
		() => () => {
			if (timerRef.current !== null) window.clearTimeout(timerRef.current);
		},
		[],
	);

	// 0,0 is what the server sends when no location was stored.
	if (location.latitude === 0 && location.longitude === 0) {
		return <p className="text-sm text-fg-muted">{text.locationMissing}</p>;
	}

	const handleCopy = async () => {
		const ok = await copyToClipboard(coordinates);
		if (!ok) return;
		setCopied(true);
		if (timerRef.current !== null) window.clearTimeout(timerRef.current);
		timerRef.current = window.setTimeout(() => setCopied(false), 2000);
	};

	return (
		<div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-fg-secondary">
			<MapPin className="size-4 shrink-0" aria-hidden="true" />
			<a
				href={buildGoogleMapsUrl(location)}
				target="_blank"
				rel="noopener noreferrer"
				className="inline-flex min-h-9 items-center gap-1 rounded-sm font-semibold tabular-nums text-accent-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
			>
				{coordinates}
				<ExternalLink className="size-4" aria-hidden="true" />
				<span className="sr-only">{text.openInMaps}</span>
			</a>
			<button
				type="button"
				onClick={handleCopy}
				className="inline-flex min-h-9 items-center gap-1 rounded border border-line-strong bg-surface px-2.5 font-semibold text-fg-label hover:border-accent hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
			>
				{copied ? (
					<Check className="size-4" aria-hidden="true" />
				) : (
					<Copy className="size-4" aria-hidden="true" />
				)}
				<span aria-live="polite">
					{copied ? text.copied : text.copyCoordinates}
				</span>
			</button>
			{showTime ? (
				<span className="text-fg-muted">
					{new Date(location.capturedAt).toLocaleString("en-GB", {
						day: "2-digit",
						month: "2-digit",
						year: "numeric",
						hour: "2-digit",
						minute: "2-digit",
					})}
				</span>
			) : null}
		</div>
	);
}
