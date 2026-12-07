// modules/audit/shared/checklist/EvidenceCaptureField.tsx
//
// Live-camera evidence capture with MANDATORY location.
//
// This component only captures and displays. Uploading, retrying and
// removing are decided by the parent through onCapture / onRetry /
// onRemove, so a photo is never shown as "uploaded" before the server
// has confirmed it.
//
// Nothing is written to browser storage: captured photos live in memory
// until uploaded.

import React from "react";
import {
	AlertTriangle,
	Camera,
	CheckCircle2,
	Download,
	Eye,
	ExternalLink,
	Loader2,
	MapPin,
	Plus,
	RefreshCw,
	Trash2,
	WifiOff,
	ZoomIn,
	ZoomOut,
} from "lucide-react";

import { Modal } from "../../../../components/common/Modal";
import { validateUploadFile } from "../../../../components/ui/FileUpload/fileUpload.helpers";
import { AUDIT_EXECUTION_RULES } from "../execution/audit-execution.config.ts";
import {
	auditExecutionContent as content,
	formatAuditMessage as format,
} from "../execution/audit-execution.content.ts";
import GeoLocationLink, { buildGoogleMapsUrl } from "./GeoLocationLink";

import type { FileUploadValue } from "../../../../components/ui/FileUpload/fileUpload.types";

/**
 * LOCAL      captured on this device, not sent to the server yet
 * UPLOADING  request in flight
 * UPLOADED   server confirmed (only these count as evidence)
 * FAILED     upload failed, user can retry or remove
 */
export type EvidenceUploadStatus =
	| "LOCAL"
	| "UPLOADING"
	| "UPLOADED"
	| "FAILED";

export type GeoCoordinates = {
	latitude: number;
	longitude: number;
	accuracy?: number;
	capturedAt: string; // ISO timestamp
};

/** Editable (draft) shape of one evidence photo. */
export type LivePhotoValue = Omit<FileUploadValue, "id"> & {
	id: string;
	/** Mandatory for audit evidence (see AUDIT_EXECUTION_RULES.evidence). */
	location?: GeoCoordinates;
	locationLabel?: string;
	/** true while the item sits in the offline queue, unsent. */
	pendingSync?: boolean;
	uploadStatus: EvidenceUploadStatus;
	/** 0-100, only meaningful while UPLOADING. */
	uploadProgress?: number;
	uploadError?: string;
};
const text = content.evidence;

// ── Helpers ───────────────────────────────────────────────────────────

// eslint-disable-next-line react-refresh/only-export-components
export function getCurrentPosition(): Promise<GeoCoordinates> {
	return new Promise((resolve, reject) => {
		if (!("geolocation" in navigator)) {
			reject(new Error(text.locationUnsupported));
			return;
		}
		navigator.geolocation.getCurrentPosition(
			(position) =>
				resolve({
					latitude: position.coords.latitude,
					longitude: position.coords.longitude,
					accuracy: position.coords.accuracy,
					capturedAt: new Date().toISOString(),
				}),
			(error) =>
				reject(
					new Error(
						error.code === error.PERMISSION_DENIED
							? text.locationDenied
							: text.locationFailed,
					),
				),
			{
				enableHighAccuracy: true,
				timeout: AUDIT_EXECUTION_RULES.evidence.locationTimeoutMs,
				maximumAge: 0,
			},
		);
	});
}

const pad = (value: number) => String(value).padStart(2, "0");

/** dd/mm/yyyy hh:mm, in the device's time zone. */
const formatStampTime = (iso: string): string => {
	const date = new Date(iso);
	return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** 0,0 is what the server sends when no location was stored. */
const hasLocation = (
	location: GeoCoordinates | undefined,
): location is GeoCoordinates =>
	!!location && (location.latitude !== 0 || location.longitude !== 0);

/** Burns the coordinates and capture time into the bottom of the photo. */
function stampImage(
	context: CanvasRenderingContext2D,
	width: number,
	height: number,
	location: GeoCoordinates,
) {
	const lines = [
		`Lat ${location.latitude.toFixed(5)}, Long ${location.longitude.toFixed(5)}`,
		formatStampTime(location.capturedAt),
	];
	const fontSize = Math.max(14, Math.round(Math.min(width, height) * 0.032));
	const lineHeight = Math.round(fontSize * 1.35);
	const padding = Math.round(fontSize * 0.7);
	const band = lines.length * lineHeight + padding * 2;

	context.fillStyle = "rgba(0, 0, 0, 0.6)";
	context.fillRect(0, height - band, width, band);
	context.fillStyle = "#ffffff";
	context.font = `600 ${fontSize}px sans-serif`;
	context.textBaseline = "top";
	lines.forEach((line, index) =>
		context.fillText(
			line,
			padding,
			height - band + padding + index * lineHeight,
			width - padding * 2,
		),
	);
}

/** Saves a photo to the device; opens it in a new tab if the download is blocked. */
export async function downloadPhoto(url: string, name: string): Promise<void> {
	try {
		const response = await fetch(url);
		if (!response.ok) throw new Error(response.statusText);
		const objectUrl = URL.createObjectURL(await response.blob());
		const link = document.createElement("a");
		link.href = objectUrl;
		link.download = /\.(jpe?g|png|webp)$/i.test(name) ? name : `${name}.jpg`;
		document.body.appendChild(link);
		link.click();
		link.remove();
		window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
	} catch {
		window.open(url, "_blank", "noopener,noreferrer");
	}
}

/** Downscale, stamp and re-encode so field uploads stay small on weak networks. */
function compressImage(
	file: File,
	maxDimension: number,
	quality: number,
	location: GeoCoordinates,
): Promise<Blob> {
	return new Promise((resolve, reject) => {
		const image = new Image();
		const objectUrl = URL.createObjectURL(file);

		image.onload = () => {
			const scale = Math.min(
				1,
				maxDimension / Math.max(image.width, image.height),
			);
			const canvas = document.createElement("canvas");
			canvas.width = Math.round(image.width * scale);
			canvas.height = Math.round(image.height * scale);
			const context = canvas.getContext("2d");
			if (!context) {
				URL.revokeObjectURL(objectUrl);
				reject(new Error("Canvas not supported"));
				return;
			}
			context.drawImage(image, 0, 0, canvas.width, canvas.height);
			stampImage(context, canvas.width, canvas.height, location);
			canvas.toBlob(
				(blob) => {
					URL.revokeObjectURL(objectUrl);
					if (blob) resolve(blob);
					else reject(new Error("Compression failed"));
				},
				"image/jpeg",
				quality,
			);
		};
		image.onerror = () => {
			URL.revokeObjectURL(objectUrl);
			reject(new Error("Could not read image"));
		};
		image.src = objectUrl;
	});
}

const formatBytes = (bytes: number): string => {
	const kb = bytes / 1024;
	return kb < 1024 ? `${kb.toFixed(0)} KB` : `${(kb / 1024).toFixed(1)} MB`;
};

// ── Component ─────────────────────────────────────────────────────────

const ZOOM_STEP = 0.5;
const MAX_ZOOM = 4;
const zoomButton =
	"inline-flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand disabled:opacity-50";

/** Photo viewer: +/- buttons or double-click to zoom, scroll or swipe to pan. */
export function ZoomableImage({ src, alt }: { src: string; alt: string }) {
	const [zoom, setZoom] = React.useState(1);
	React.useEffect(() => setZoom(1), [src]);
	const change = (next: number) =>
		setZoom(Math.min(MAX_ZOOM, Math.max(1, next)));

	return (
		<div className="space-y-2" data-no-swipe>
			<div className="flex items-center justify-end gap-2">
				<button
					type="button"
					className={zoomButton}
					aria-label="Zoom out"
					disabled={zoom <= 1}
					onClick={() => change(zoom - ZOOM_STEP)}
				>
					<ZoomOut className="size-4" aria-hidden="true" />
				</button>
				<button
					type="button"
					className={zoomButton}
					aria-label="Reset zoom"
					onClick={() => change(1)}
				>
					{Math.round(zoom * 100)}%
				</button>
				<button
					type="button"
					className={zoomButton}
					aria-label="Zoom in"
					disabled={zoom >= MAX_ZOOM}
					onClick={() => change(zoom + ZOOM_STEP)}
				>
					<ZoomIn className="size-4" aria-hidden="true" />
				</button>
			</div>
			<div className="h-[65vh] overflow-auto rounded-lg bg-slate-950">
				<img
					src={src}
					alt={alt}
					onDoubleClick={() => change(zoom > 1 ? 1 : 2)}
					className={`max-w-none object-contain ${zoom > 1 ? "cursor-zoom-out" : "cursor-zoom-in"}`}
					style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}
				/>
			</div>
		</div>
	);
}

export interface EvidenceCaptureFieldProps {
	value: readonly LivePhotoValue[];
	minFiles: number;
	maxFiles: number;
	required?: boolean;
	disabled?: boolean;
	/** Show photos only — no capture, retry or remove. */
	readOnly?: boolean;
	error?: string;
	onCapture: (photo: LivePhotoValue) => void;
	onRetry: (photoId: string) => void;
	onRemove: (photoId: string) => void;
	/** Longest edge after compression. */
	maxDimension?: number;
	/** JPEG quality, 0-1. */
	compressionQuality?: number;
	/** Template photo showing what is expected. */
	referencePhotoUrl?: string | null;
	/**
	 * "tiles": reference photo and camera as two large side-by-side tiles.
	 * "strip": photos in a row, ending in a dashed capture / reference tile.
	 */
	layout?: "default" | "tiles" | "strip";
	/** Photos are uploaded later (on submit), so local ones are not "waiting". */
	deferred?: boolean;
}

export const EvidenceCaptureField = React.memo(function EvidenceCaptureField({
	value,
	minFiles,
	maxFiles,
	required = false,
	disabled = false,
	readOnly = false,
	error,
	onCapture,
	onRetry,
	onRemove,
	maxDimension = 1600,
	compressionQuality = 0.75,
	referencePhotoUrl,
	layout = "default",
	deferred = false,
}: EvidenceCaptureFieldProps) {
	const isTiles = layout === "tiles";
	const isStrip = layout === "strip";
	const inputRef = React.useRef<HTMLInputElement>(null);
	const inputId = React.useId();
	const errorId = `${inputId}-error`;

	const [isCapturing, setIsCapturing] = React.useState(false);
	const [captureError, setCaptureError] = React.useState<string | null>(null);
	const [previewPhoto, setPreviewPhoto] = React.useState<LivePhotoValue | null>(
		null,
	);
	const [showReference, setShowReference] = React.useState(false);
	const [isOnline, setIsOnline] = React.useState(
		typeof navigator === "undefined" ? true : navigator.onLine,
	);

	React.useEffect(() => {
		const handleOnline = () => setIsOnline(true);
		const handleOffline = () => setIsOnline(false);
		window.addEventListener("online", handleOnline);
		window.addEventListener("offline", handleOffline);
		return () => {
			window.removeEventListener("online", handleOnline);
			window.removeEventListener("offline", handleOffline);
		};
	}, []);

	const canAddMore = value.length < maxFiles;
	const uploadedCount = value.filter(
		(p) =>
			p.uploadStatus === "UPLOADED" || (deferred && p.uploadStatus === "LOCAL"),
	).length;
	const canCapture = !disabled && !readOnly && canAddMore && !isCapturing;
	const displayedError = error ?? captureError ?? undefined;

	const openCamera = () => {
		if (!canCapture) return;
		setCaptureError(null);
		inputRef.current?.click();
	};

	const handleFileChange = async (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;

		const invalidMessage = validateUploadFile(file, "image");
		if (invalidMessage) {
			setCaptureError(invalidMessage);
			return;
		}

		// Best-effort "live capture" check; the server must enforce the real rule.
		if (
			Date.now() - file.lastModified >
			AUDIT_EXECUTION_RULES.evidence.maxCaptureAgeMs
		) {
			setCaptureError(text.notLivePhoto);
			return;
		}

		setIsCapturing(true);
		setCaptureError(null);
		try {
			// Location is mandatory: no location, no photo.
			const location = await getCurrentPosition();
			// A photo that cannot be stamped is not accepted, so no fallback here.
			const blob = await compressImage(
				file,
				maxDimension,
				compressionQuality,
				location,
			);
			const name = `evidence-${Date.now()}.jpg`;
			const prepared = new File([blob], name, { type: "image/jpeg" });

			onCapture({
				id: crypto.randomUUID(),
				file: prepared,
				url: URL.createObjectURL(prepared),
				name,
				type: prepared.type,
				size: prepared.size,
				extension: "jpg",
				sizeLabel: formatBytes(prepared.size),
				isLocal: true,
				caption: "",
				location,
				uploadStatus: "LOCAL",
			});
		} catch (captureFailure) {
			setCaptureError(
				captureFailure instanceof Error
					? captureFailure.message
					: text.locationFailed,
			);
		} finally {
			setIsCapturing(false);
		}
	};

	return (
		<div className="form-field live-photo-upload-field" data-no-swipe>
			{!isOnline ? (
				<p className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-caution-text">
					<WifiOff className="size-3.5" aria-hidden="true" />
					{deferred ? text.offlineDeferred : text.offlineNotice}
				</p>
			) : null}

			{!readOnly ? (
				<>
					{!isStrip ? (
						<p className="mb-2 text-xs text-fg-secondary">
							{text.permissionHint}
						</p>
					) : null}
					<input
						id={inputId}
						ref={inputRef}
						type="file"
						accept="image/*"
						capture="environment"
						className="file-upload-native-input"
						disabled={disabled}
						aria-invalid={Boolean(displayedError)}
						aria-describedby={displayedError ? errorId : undefined}
						onChange={handleFileChange}
					/>
				</>
			) : null}

			{isTiles ? (
				<div className="audit-photo-tiles">
					{referencePhotoUrl ? (
						<button
							type="button"
							className="audit-photo-tile"
							onClick={() => setShowReference(true)}
							aria-label={text.viewReference}
						>
							<img src={referencePhotoUrl} alt="" loading="lazy" />
							<span className="audit-photo-tile-caption">
								<Eye className="size-3.5" aria-hidden="true" />
								{text.referencePhoto}
							</span>
						</button>
					) : null}
					{!readOnly ? (
						<button
							type="button"
							className="audit-photo-tile audit-photo-tile-capture"
							onClick={openCamera}
							disabled={!canCapture}
						>
							{isCapturing ? (
								<Loader2 className="size-6 animate-spin" aria-hidden="true" />
							) : (
								<Camera className="size-6" aria-hidden="true" />
							)}
							<span className="text-sm font-semibold">
								{isCapturing
									? text.processing
									: value.length === 0
										? text.takePhoto
										: text.addPhoto}
							</span>
							<span className="text-xs tabular-nums">
								{format(text.counter, { count: uploadedCount, max: maxFiles })}
								{required && uploadedCount < minFiles
									? ` · ${format(text.minimumRequired, { min: minFiles })}`
									: ""}
							</span>
						</button>
					) : null}
				</div>
			) : isStrip ? null : (
				<div className="flex flex-wrap items-center gap-2">
					{!readOnly ? (
						<button
							type="button"
							onClick={openCamera}
							disabled={!canCapture}
							className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-xs font-semibold text-fg-label transition-colors hover:border-accent hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50"
						>
							{isCapturing ? (
								<Loader2 className="size-4 animate-spin" aria-hidden="true" />
							) : value.length === 0 ? (
								<Camera className="size-4" aria-hidden="true" />
							) : (
								<Plus className="size-4" aria-hidden="true" />
							)}
							{isCapturing
								? text.processing
								: value.length === 0
									? text.takePhoto
									: text.addPhoto}
						</button>
					) : null}

					<span className="text-xs font-medium tabular-nums text-fg-secondary">
						{format(text.counter, { count: uploadedCount, max: maxFiles })}
						{required && uploadedCount < minFiles
							? ` · ${format(text.minimumRequired, { min: minFiles })}`
							: ""}
					</span>
				</div>
			)}

			{isStrip || value.length > 0 || (referencePhotoUrl && !isTiles) ? (
				<ul
					className={
						isStrip
							? "audit-photo-strip"
							: "mt-3 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap"
					}
				>
					{value.map((photo) => (
						<li key={photo.id}>
							<PhotoCard
								photo={photo}
								readOnly={readOnly}
								disabled={disabled}
								deferred={deferred}
								onPreview={() => setPreviewPhoto(photo)}
								onRetry={() => onRetry(photo.id)}
								onRemove={() => onRemove(photo.id)}
							/>
						</li>
					))}
					{isStrip ? (
						<li>
							<div className="audit-strip-tile">
								{referencePhotoUrl ? (
									<img src={referencePhotoUrl} alt="" loading="lazy" />
								) : null}
								<button
									type="button"
									className="audit-strip-capture"
									onClick={openCamera}
									disabled={!canCapture}
								>
									{isCapturing ? (
										<Loader2
											className="size-5 animate-spin"
											aria-hidden="true"
										/>
									) : (
										<Camera className="size-5" aria-hidden="true" />
									)}
									<span>
										{isCapturing ? text.processing : text.tapToCapture}
									</span>
								</button>
								{referencePhotoUrl ? (
									<button
										type="button"
										className="audit-strip-reference"
										onClick={() => setShowReference(true)}
										aria-label={text.viewReference}
									>
										<Eye className="size-3" aria-hidden="true" />
										{text.reference}
									</button>
								) : null}
							</div>
							{referencePhotoUrl ? (
								<p className="mt-1 text-xs text-fg-secondary">
									{text.expectedView}
								</p>
							) : null}
						</li>
					) : null}
					{referencePhotoUrl && !isTiles && !isStrip ? (
						<li>
							<button
								type="button"
								onClick={() => setShowReference(true)}
								className="group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:w-44"
								aria-label={text.viewReference}
							>
								<span className="block aspect-square overflow-hidden rounded-lg border-2 border-dashed border-line-strong bg-surface-muted group-hover:border-accent">
									<img
										src={referencePhotoUrl}
										alt={text.referencePhoto}
										className="size-full object-cover opacity-80"
										loading="lazy"
									/>
								</span>
								<span className="mt-1 flex items-center gap-1 text-xs font-medium text-fg-secondary">
									<Eye className="size-3" aria-hidden="true" />
									{text.referencePhoto}
								</span>
							</button>
						</li>
					) : null}
				</ul>
			) : null}

			{isStrip && !readOnly ? (
				<p className="mt-2 text-xs text-fg-secondary">
					{required && uploadedCount < minFiles
						? `${format(text.minimumRequired, { min: minFiles })}. `
						: ""}
					{text.permissionHint}
				</p>
			) : null}

			{displayedError ? (
				<p id={errorId} className="form-error-text mt-2" role="alert">
					{displayedError}
				</p>
			) : null}

			<Modal
				open={Boolean(previewPhoto)}
				title={previewPhoto?.name ?? text.previewTitle}
				size="xl"
				onClose={() => setPreviewPhoto(null)}
			>
				{previewPhoto ? (
					<div className="space-y-3">
						<ZoomableImage
							src={previewPhoto.url}
							alt={format(text.photoAlt, { name: previewPhoto.name })}
						/>
						{hasLocation(previewPhoto.location) ? (
							<GeoLocationLink location={previewPhoto.location} />
						) : (
							<p className="text-xs text-fg-muted">{text.locationMissing}</p>
						)}
						{previewPhoto.uploadStatus === "UPLOADED" ? (
							<button
								type="button"
								onClick={() =>
									void downloadPhoto(previewPhoto.url, previewPhoto.name)
								}
								className={cardButton}
							>
								<Download className="size-4" aria-hidden="true" />
								{text.download}
							</button>
						) : null}
					</div>
				) : null}
			</Modal>

			<Modal
				open={showReference && Boolean(referencePhotoUrl)}
				title={text.referencePhoto}
				size="xl"
				onClose={() => setShowReference(false)}
			>
				{referencePhotoUrl ? (
					<ZoomableImage src={referencePhotoUrl} alt={text.referencePhoto} />
				) : null}
			</Modal>
		</div>
	);
});

const cardButton =
	"inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-semibold text-fg-label hover:border-accent hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:w-auto";

// ── Photo card ────────────────────────────────────────────────────────

interface PhotoCardProps {
	photo: LivePhotoValue;
	readOnly: boolean;
	disabled: boolean;
	deferred: boolean;
	onPreview: () => void;
	onRetry: () => void;
	onRemove: () => void;
}

const PhotoCard = React.memo(function PhotoCard({
	photo,
	readOnly,
	disabled,
	deferred,
	onPreview,
	onRetry,
	onRemove,
}: PhotoCardProps) {
	const isUploading = photo.uploadStatus === "UPLOADING";
	const isFailed = photo.uploadStatus === "FAILED";
	const isLocal = photo.uploadStatus === "LOCAL";
	const isQueued = isLocal && !deferred;

	return (
		<div className="w-full sm:w-44">
			<div className="group relative aspect-square overflow-hidden rounded-lg border border-line bg-surface-muted">
				<button
					type="button"
					onClick={onPreview}
					className="block size-full overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
					aria-label={format(text.viewPhoto, { name: photo.name })}
				>
					<img
						src={photo.url}
						alt={format(text.photoAlt, { name: photo.name })}
						className="h-full w-full object-cover"
						loading="lazy"
					/>
					<span className="absolute right-1 bottom-1 inline-flex size-6 items-center justify-center rounded-md bg-black/65 text-white">
						<Eye className="size-3.5" aria-hidden="true" />
					</span>
				</button>

				{!readOnly && !disabled && !isUploading ? (
					<button
						type="button"
						className="absolute top-1 right-1 inline-flex size-8 items-center justify-center rounded-md bg-black/65 text-white transition-colors hover:bg-danger-text focus-visible:outline-2 focus-visible:outline-white"
						aria-label={format(text.removePhoto, { name: photo.name })}
						onClick={onRemove}
					>
						<Trash2 className="size-4" aria-hidden="true" />
					</button>
				) : null}

				{isUploading ? (
					<div
						className="absolute inset-x-0 bottom-0 h-1.5 bg-black/30"
						role="progressbar"
						aria-label={text.uploading}
						aria-valuemin={0}
						aria-valuemax={100}
						aria-valuenow={photo.uploadProgress ?? 0}
					>
						<div
							className="h-full bg-accent transition-[width]"
							style={{ width: `${photo.uploadProgress ?? 0}%` }}
						/>
					</div>
				) : null}
			</div>

			{/* Status is always text + icon, never colour alone. */}
			<p
				className="mt-1 flex items-center gap-1.5 text-sm font-medium leading-tight"
				aria-live="polite"
			>
				{isUploading ? (
					<>
						<Loader2
							className="size-3 animate-spin text-fg-secondary"
							aria-hidden="true"
						/>
						<span className="text-fg-secondary">{text.uploading}</span>
					</>
				) : isFailed ? (
					<>
						<AlertTriangle
							className="size-3 text-danger-text"
							aria-hidden="true"
						/>
						<span className="text-danger-text">{text.failed}</span>
					</>
				) : isQueued ? (
					<>
						<WifiOff className="size-3 text-caution-text" aria-hidden="true" />
						<span className="text-caution-text">{text.queued}</span>
					</>
				) : (
					<>
						<CheckCircle2
							className="size-3 text-positive-text"
							aria-hidden="true"
						/>
						<span className="text-positive-text">
							{isLocal ? text.added : text.uploaded}
						</span>
					</>
				)}
			</p>

			{hasLocation(photo.location) ? (
				<div className="mt-1 space-y-1 text-sm leading-snug text-fg-secondary">
					<p className="flex items-start gap-1.5 tabular-nums">
						<MapPin
							className="mt-0.5 size-4 shrink-0 text-fg-muted"
							aria-hidden="true"
						/>
						<span className="break-words">
							{text.latitude} {photo.location.latitude.toFixed(5)}
							<br />
							{text.longitude} {photo.location.longitude.toFixed(5)}
						</span>
					</p>
					<a
						href={buildGoogleMapsUrl(photo.location)}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-accent-text underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-focus"
					>
						{text.viewOnMap}
						<ExternalLink className="size-4" aria-hidden="true" />
					</a>
					<p className="tabular-nums text-fg-muted">
						{text.takenAt} {formatStampTime(photo.location.capturedAt)}
					</p>
				</div>
			) : (
				<p className="mt-1 text-sm text-fg-muted">{text.locationMissing}</p>
			)}

			{readOnly && photo.uploadStatus === "UPLOADED" ? (
				<button
					type="button"
					onClick={() => void downloadPhoto(photo.url, photo.name)}
					className={`${cardButton} mt-1.5 sm:w-full`}
				>
					<Download className="size-4" aria-hidden="true" />
					{text.download}
				</button>
			) : null}

			{photo.uploadError ? (
				<p
					className="mt-0.5 text-xs leading-tight text-danger-text"
					role="alert"
				>
					{photo.uploadError}
				</p>
			) : null}

			{isFailed && !readOnly && !disabled ? (
				<button
					type="button"
					onClick={onRetry}
					className="mt-1 inline-flex min-h-8 items-center gap-1 rounded border border-line-strong bg-surface px-2 text-xs font-semibold text-fg-label hover:border-accent hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
				>
					<RefreshCw className="size-3" aria-hidden="true" />
					{text.retry}
				</button>
			) : null}
		</div>
	);
});
