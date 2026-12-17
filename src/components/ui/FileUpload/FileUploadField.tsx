import React from "react";
import {
	Download,
	Eye,
	FileText,
	ImageIcon,
	Plus,
	RefreshCw,
	Trash2,
	Upload,
} from "lucide-react";

import Button from "../../common/Button";
import { Modal } from "../../common/Modal";

import type {
	FileUploadFieldProps,
	FileUploadPreviewVariant,
	FileUploadValue,
	MultipleFileUploadFieldProps,
	SingleFileUploadFieldProps,
} from "./fileUpload.types";

import {
	createFileUploadValue,
	getAcceptByKind,
	isImageUpload,
	isPdfUpload,
	revokeFilePreview,
	validateUploadFile,
} from "./fileUpload.helpers";
import FormInput from "../../forms/FormInput";
import HelperTooltip from "../../common/HelperTooltip";

const joinClassNames = (
	...classNames: Array<string | false | null | undefined>
): string => classNames.filter(Boolean).join(" ");

const getValueId = (value: FileUploadValue): string =>
	value.id ?? `${value.name}-${value.size}-${value.url}`;

const triggerAnchorDownload = (
	href: string,
	fileName: string,
	openInNewTab = false,
) => {
	const link = document.createElement("a");

	link.href = href;
	link.download = fileName;
	link.rel = "noopener noreferrer";

	if (openInNewTab) {
		link.target = "_blank";
	}

	document.body.appendChild(link);
	link.click();
	link.remove();
};

// The `download` attribute is ignored for cross-origin URLs (e.g. signed
// storage links), so fetch the file as a blob first and download that.
// If the fetch is blocked (CORS etc.), fall back to opening the URL in a
// new tab so the user can still save it.
const downloadUploadedFile = async (value: FileUploadValue): Promise<void> => {
	if (!value.url) return;

	const fileName = value.name?.trim() || "download";

	try {
		const response = await fetch(value.url);

		if (!response.ok) {
			throw new Error(`Download failed with status ${response.status}`);
		}

		const blobUrl = URL.createObjectURL(await response.blob());

		triggerAnchorDownload(blobUrl, fileName);
		window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
	} catch {
		triggerAnchorDownload(value.url, fileName, true);
	}
};

export const FileUploadField = React.memo((props: FileUploadFieldProps) => {
	const {
		kind = "document",
		label = "Upload File",
		tooltip,
		description,
		required = false,
		error,
		disabled = false,
		readonly = false,
		heightClassName = "",
		className = "",
		inputName,
		showActions = true,
		previewVariant = "card",
		enableCaption = false,
		captionRequired = false,
		captionLabel = "Photo caption",
		captionPlaceholder = "Describe what is shown in this photo",
		captionError,
		captionForAllFiles = false,
		maxFiles,
	} = props;

	const isMultiple = props.multiple === true;
	const values = React.useMemo<FileUploadValue[]>(
		() => (isMultiple ? props.value : props.value ? [props.value] : []),
		[isMultiple, props.value],
	);

	const inputRef = React.useRef<HTMLInputElement>(null);
	const latestValuesRef = React.useRef<FileUploadValue[]>(values);
	const [replacingId, setReplacingId] = React.useState<string | null>(null);
	const [selectionError, setSelectionError] = React.useState<string | null>(
		null,
	);
	const [previewValue, setPreviewValue] =
		React.useState<FileUploadValue | null>(null);

	const inputId = React.useId();
	const errorId = `${inputId}-error`;

	React.useEffect(() => {
		latestValuesRef.current = values;
	}, [values]);

	React.useEffect(() => {
		return () => {
			latestValuesRef.current.forEach((item) => revokeFilePreview(item));
		};
	}, []);

	const openFilePicker = React.useCallback(
		(event?: React.MouseEvent, replaceValue?: FileUploadValue) => {
			event?.preventDefault();
			event?.stopPropagation();

			if (disabled || readonly) {
				return;
			}

			setReplacingId(replaceValue ? getValueId(replaceValue) : null);
			inputRef.current?.click();
		},
		[disabled, readonly],
	);

	const emitSingleChange = React.useCallback(
		(
			nextValue: FileUploadValue | null,
			previousValue: FileUploadValue | null,
		) => {
			const singleProps = props as SingleFileUploadFieldProps;
			singleProps.onChange(nextValue, {
				action: previousValue ? (nextValue ? "replace" : "remove") : "add",
				previousValue,
				affectedValue: nextValue ?? previousValue,
			});
		},
		[props],
	);

	const emitMultipleChange = React.useCallback(
		(
			nextValues: FileUploadValue[],
			action: "add" | "replace" | "remove" | "update",
			affectedValue?: FileUploadValue | null,
		) => {
			const multipleProps = props as MultipleFileUploadFieldProps;
			multipleProps.onChange(nextValues, {
				action,
				previousValue: multipleProps.value,
				affectedValue,
			});
		},
		[props],
	);

	const handleFileChange = React.useCallback(
		(event: React.ChangeEvent<HTMLInputElement>) => {
			const selectedFiles = Array.from(event.target.files ?? []);
			event.target.value = "";

			if (selectedFiles.length === 0) {
				setReplacingId(null);
				return;
			}

			const invalidMessage = selectedFiles
				.map((file) => validateUploadFile(file, kind))
				.find(Boolean);

			if (invalidMessage) {
				setSelectionError(invalidMessage);
				setReplacingId(null);
				return;
			}

			setSelectionError(null);
			const createdValues = selectedFiles.map(createFileUploadValue);

			if (!isMultiple) {
				const previousValue = props.value;
				const nextValue = createdValues[0];

				if (previousValue?.isLocal) {
					revokeFilePreview(previousValue);
				}

				emitSingleChange(nextValue, previousValue);
				setReplacingId(null);
				return;
			}

			const currentValues = props.value;
			if (replacingId) {
				const replacement = createdValues[0];
				const replacedValue = currentValues.find(
					(item) => getValueId(item) === replacingId,
				);

				if (!replacedValue) {
					createdValues.forEach(revokeFilePreview);
					setReplacingId(null);
					return;
				}

				if (replacedValue.isLocal) {
					revokeFilePreview(replacedValue);
				}

				const nextValues = currentValues.map((item) =>
					getValueId(item) === replacingId ? replacement : item,
				);

				emitMultipleChange(nextValues, "replace", replacement);
				setReplacingId(null);
				return;
			}

			const remainingSlots = maxFiles
				? Math.max(maxFiles - currentValues.length, 0)
				: createdValues.length;
			const acceptedValues = createdValues.slice(0, remainingSlots);
			const rejectedValues = createdValues.slice(remainingSlots);
			rejectedValues.forEach(revokeFilePreview);

			if (acceptedValues.length === 0) {
				setSelectionError(`You can upload a maximum of ${maxFiles} files.`);
				return;
			}

			if (rejectedValues.length > 0) {
				setSelectionError(
					`Only ${remainingSlots} more file(s) can be uploaded.`,
				);
			}

			emitMultipleChange(
				[...currentValues, ...acceptedValues],
				"add",
				acceptedValues[acceptedValues.length - 1],
			);
		},
		[
			emitMultipleChange,
			emitSingleChange,
			isMultiple,
			kind,
			maxFiles,
			props,
			replacingId,
		],
	);

	const handleRemove = React.useCallback(
		(valueToRemove: FileUploadValue, event?: React.MouseEvent) => {
			event?.preventDefault();
			event?.stopPropagation();

			if (disabled || readonly) {
				return;
			}

			if (valueToRemove.isLocal) {
				revokeFilePreview(valueToRemove);
			}

			if (isMultiple) {
				const nextValues = props.value.filter(
					(item) => getValueId(item) !== getValueId(valueToRemove),
				);
				emitMultipleChange(nextValues, "remove", valueToRemove);
				return;
			}

			emitSingleChange(null, props.value);
		},
		[
			disabled,
			emitMultipleChange,
			emitSingleChange,
			isMultiple,
			props,
			readonly,
		],
	);

	const handleDownload = React.useCallback(
		(valueToDownload: FileUploadValue, event?: React.MouseEvent) => {
			event?.preventDefault();
			event?.stopPropagation();

			void downloadUploadedFile(valueToDownload);
		},
		[],
	);

	const handleCaptionChange = React.useCallback(
		(valueToUpdate: FileUploadValue, caption: string) => {
			if (disabled || readonly) {
				return;
			}

			const nextValue = { ...valueToUpdate, caption };

			if (isMultiple) {
				const nextValues = props.value.map((item) =>
					getValueId(item) === getValueId(valueToUpdate) ? nextValue : item,
				);
				emitMultipleChange(nextValues, "update", nextValue);
				return;
			}

			const singleProps = props as SingleFileUploadFieldProps;
			singleProps.onChange(nextValue, {
				action: "update",
				previousValue: valueToUpdate,
				affectedValue: nextValue,
			});
		},
		[disabled, emitMultipleChange, isMultiple, props, readonly],
	);

	const accept = React.useMemo(() => getAcceptByKind(kind), [kind]);
	const canAddMore = !maxFiles || values.length < maxFiles;
	const renderedError = selectionError ?? error;

	return (
		<div
			className={joinClassNames(
				"form-field",
				"file-upload-field",
				isMultiple && "file-upload-field--multiple",
				renderedError && "has-error",
				className,
			)}
		>
			{label ? (
				<div className="form-label-row">
					<label htmlFor={inputId} className="form-label">
						{label}
						{required ? <span className="form-required"> *</span> : null}
					</label>
					{tooltip && !error ? (
						<HelperTooltip label={label} text={tooltip} />
					) : null}
					{isMultiple && maxFiles ? (
						<span className="file-upload-count">
							{values.length}/{maxFiles}
						</span>
					) : null}
				</div>
			) : null}

			<input
				id={inputId}
				ref={inputRef}
				name={inputName}
				type="file"
				accept={accept}
				multiple={isMultiple && replacingId === null}
				className="file-upload-native-input"
				// Not a Tab stop: it is visually hidden and the visible
				// "Choose a file" button opens it. (The label still targets it.)
				tabIndex={-1}
				disabled={disabled || readonly}
				aria-invalid={Boolean(renderedError)}
				aria-describedby={renderedError ? errorId : undefined}
				onChange={handleFileChange}
			/>

			{values.length > 0 ? (
				<div
					className={joinClassNames(
						"file-upload-list",
						previewVariant === "line"
							? "file-upload-list--lines"
							: isMultiple
								? "file-upload-list--grid"
								: "file-upload-list--stack",
					)}
				>
					{values.map((item, index) => (
						<FileUploadPreviewCard
							key={getValueId(item)}
							value={item}
							index={index}
							variant={previewVariant}
							heightClassName={heightClassName}
							readonly={readonly}
							disabled={disabled}
							showActions={showActions}
							enableCaption={enableCaption}
							captionForAllFiles={captionForAllFiles}
							captionRequired={captionRequired}
							captionLabel={captionLabel}
							captionPlaceholder={captionPlaceholder}
							captionError={captionError}
							onCaptionChange={handleCaptionChange}
							onPreview={() => setPreviewValue(item)}
							onDownload={(event) => handleDownload(item, event)}
							onReplace={(event) => openFilePicker(event, item)}
							onRemove={(event) => handleRemove(item, event)}
						/>
					))}

					{isMultiple && canAddMore && !readonly ? (
						<button
							type="button"
							className="file-upload-add-more"
							disabled={disabled}
							onClick={(event) => openFilePicker(event)}
						>
							<span>Add another file</span>
							<Plus aria-hidden="true" />
						</button>
					) : null}
				</div>
			) : (
				<FileUploadEmptyState
					label={label}
					required={required}
					description={description}
					heightClassName={heightClassName}
					disabled={disabled || readonly}
					multiple={isMultiple}
					compact={previewVariant === "chip"}
					onClick={(event) => openFilePicker(event)}
				/>
			)}

			{renderedError ? (
				<p id={errorId} className="form-error-text" role="alert">
					{renderedError}
				</p>
			) : null}

			<FileUploadPreviewModal
				value={previewValue}
				onClose={() => setPreviewValue(null)}
			/>
		</div>
	);
});

FileUploadField.displayName = "FileUploadField";

type PreviewCardProps = {
	value: FileUploadValue;
	index: number;
	variant: FileUploadPreviewVariant;
	heightClassName: string;
	readonly: boolean;
	disabled: boolean;
	showActions: boolean;
	enableCaption: boolean;
	captionRequired: boolean;
	captionLabel: string;
	captionPlaceholder: string;
	captionError?: string;
	captionForAllFiles: boolean;
	onCaptionChange: (value: FileUploadValue, caption: string) => void;
	onPreview: () => void;
	onDownload: (event?: React.MouseEvent) => void;
	onReplace: (event?: React.MouseEvent) => void;
	onRemove: (event?: React.MouseEvent) => void;
};

const FileUploadPreviewCard = React.memo(
	({
		value,
		index,
		variant,
		heightClassName,
		readonly,
		disabled,
		showActions,
		enableCaption,
		captionRequired,
		captionLabel,
		captionPlaceholder,
		captionError,
		captionForAllFiles,
		onCaptionChange,
		onPreview,
		onDownload,
		onReplace,
		onRemove,
	}: PreviewCardProps) => {
		const showImagePreview = isImageUpload(value);
		const showPdfPreview = isPdfUpload(value);
		const captionId = React.useId();

		// Download is offered in view (read-only) mode whenever the file has a
		// URL. In edit mode the user already has replace/remove/preview.
		const showDownload = readonly && Boolean(value.url);

		if (variant === "chip") {
			const handlePreview = (event: React.MouseEvent) => {
				event.preventDefault();
				event.stopPropagation();
				onPreview();
			};

			// One row at input height, so it can sit in a field row next to
			// Amount and the Add/Reset buttons. Styled in .file-upload-preview-chip.
			return (
				<div className="file-upload-preview-chip">
					<FileText aria-hidden="true" className="file-upload-chip-icon" />

					<button
						type="button"
						className="file-upload-chip-name"
						title={value.name}
						disabled={!value.url}
						onClick={handlePreview}
					>
						{value.name}
					</button>

					{showActions ? (
						<div className="file-upload-chip-actions">
							{!readonly && !disabled ? (
								<Button
									type="button"
									appearance="icon"
									variant="secondary"
									size="sm"
									Icon={RefreshCw}
									aria-label={`Replace ${value.name}`}
									onClick={onReplace}
								/>
							) : null}
							<Button
								type="button"
								appearance="icon"
								variant="secondary"
								size="sm"
								Icon={Eye}
								aria-label={`Preview ${value.name}`}
								onClick={handlePreview}
								disabled={!value.url}
							/>
							{showDownload ? (
								<Button
									type="button"
									appearance="icon"
									variant="secondary"
									size="sm"
									Icon={Download}
									aria-label={`Download ${value.name}`}
									onClick={onDownload}
								/>
							) : null}
							{!readonly && !disabled ? (
								<Button
									type="button"
									appearance="icon"
									variant="secondary"
									size="sm"
									Icon={Trash2}
									aria-label={`Remove ${value.name}`}
									onClick={onRemove}
								/>
							) : null}
						</div>
					) : null}
				</div>
			);
		}

		if (variant === "line") {
			return (
				<div className="file-upload-preview-line">
					<button
						type="button"
						className="file-upload-line-name"
						title={value.name}
						disabled={!value.url}
						onClick={(event) => {
							event.preventDefault();
							event.stopPropagation();
							onPreview();
						}}
					>
						{value.name}
					</button>

					{showActions ? (
						<div className="file-upload-preview-actions">
							{!readonly && !disabled ? (
								<Button
									type="button"
									appearance="icon"
									variant="secondary"
									size="sm"
									Icon={RefreshCw}
									aria-label={`Replace ${value.name}`}
									onClick={onReplace}
								/>
							) : null}
							<Button
								type="button"
								appearance="icon"
								variant="secondary"
								size="sm"
								Icon={Eye}
								aria-label={`Preview ${value.name}`}
								onClick={(event) => {
									event.preventDefault();
									event.stopPropagation();
									onPreview();
								}}
								disabled={!value.url}
							/>

							{showDownload ? (
								<Button
									appearance="icon"
									variant="secondary"
									size="sm"
									type="button"
									aria-label={`Download ${value.name}`}
									title="Download"
									onClick={onDownload}
									Icon={Download}
								/>
							) : null}

							{!readonly && !disabled ? (
								<Button
									type="button"
									appearance="icon"
									variant="secondary"
									size="sm"
									Icon={Trash2}
									aria-label={`Remove ${value.name}`}
									onClick={onRemove}
								/>
							) : null}
						</div>
					) : null}
				</div>
			);
		}

		return (
			<div
				className={joinClassNames(
					"file-upload-preview",
					showImagePreview && "file-upload-preview-image",
					heightClassName,
					// readonly && "flex",
				)}
			>
				<div className="file-upload-preview-body">
					<div className="file-upload-preview-thumbnail">
						{showImagePreview ? (
							<img
								src={value.url}
								alt={value.caption?.trim() || value.name}
								className="file-upload-preview-image-content"
								loading="lazy"
							/>
						) : (
							<div className="file-upload-document-icon">
								{showPdfPreview ? (
									<FileText aria-hidden="true" />
								) : (
									<ImageIcon aria-hidden="true" />
								)}
							</div>
						)}
					</div>

					<div className="file-upload-document-copy">
						<p className="file-upload-file-name" title={value.name}>
							{value.name}
						</p>
						<p className="file-upload-file-meta">
							{showImagePreview
								? "Image"
								: showPdfPreview
									? "PDF document"
									: "Uploaded file"}
							{value.sizeLabel ? ` · ${value.sizeLabel}` : ""}
						</p>
					</div>
				</div>
				{showActions ? (
					<div className="file-upload-preview-actions">
						{!readonly && !disabled ? (
							<Button
								type="button"
								appearance="icon"
								variant="secondary"
								size="sm"
								Icon={RefreshCw}
								iconSize={18}
								aria-label={`Replace ${value.name}`}
								onClick={onReplace}
							/>
						) : null}

						<Button
							type="button"
							appearance="icon"
							variant="secondary"
							aria-label={`Preview ${value.name}`}
							onClick={(event) => {
								event.preventDefault();
								event.stopPropagation();
								onPreview();
							}}
							disabled={!value.url}
							Icon={Eye}
							iconSize={18}
							size="sm"
						/>

						{showDownload ? (
							<Button
								type="button"
								appearance="icon"
								variant="secondary"
								size="sm"
								Icon={Download}
								iconSize={18}
								aria-label={`Download ${value.name}`}
								onClick={onDownload}
							/>
						) : null}

						{!readonly && !disabled ? (
							<Button
								type="button"
								appearance="icon"
								variant="secondary"
								size="sm"
								Icon={Trash2}
								iconSize={18}
								aria-label={`Remove ${value.name}`}
								onClick={onRemove}
							/>
						) : null}
					</div>
				) : null}

				{enableCaption && (showImagePreview || captionForAllFiles) ? (
					<div className="file-upload-caption-field">
						<label htmlFor={captionId} className="form-label">
							{captionLabel}
							{captionRequired ? (
								<span className="form-required"> *</span>
							) : null}
						</label>
						<FormInput
							id={captionId}
							name={`file-caption-${index}`}
							value={value.caption ?? ""}
							placeholder={captionPlaceholder}
							disabled={disabled}
							readOnly={readonly}
							required={captionRequired}
							className="file-upload-caption-input"
							aria-invalid={Boolean(captionError)}
							onChange={(event) => onCaptionChange(value, event.target.value)}
						/>
						{captionError ? (
							<p className="form-error-text" role="alert">
								{captionError}
							</p>
						) : null}
					</div>
				) : null}
			</div>
		);
	},
);

FileUploadPreviewCard.displayName = "FileUploadPreviewCard";

type FileUploadPreviewModalProps = {
	value: FileUploadValue | null;
	onClose: () => void;
};

const FileUploadPreviewModal = ({
	value,
	onClose,
}: FileUploadPreviewModalProps) => {
	const canPreviewImage = value ? isImageUpload(value) : false;
	const canPreviewPdf = value ? isPdfUpload(value) : false;

	return (
		<Modal
			open={Boolean(value)}
			title={value?.name ?? "File preview"}
			size="xl"
			className="file-upload-preview-modal"
			onClose={onClose}
			ariaLabel="Uploaded file preview"
		>
			{value ? (
				<div className="file-upload-preview-modal-content">
					{canPreviewImage ? (
						<img
							src={value.url}
							alt={value.caption?.trim() || value.name}
							className="file-upload-preview-modal-image"
						/>
					) : canPreviewPdf ? (
						<iframe
							src={value.url}
							title={value.name}
							className="file-upload-preview-modal-frame"
						/>
					) : (
						<div className="file-upload-preview-modal-fallback">
							<FileText aria-hidden="true" />
							<p>This file type cannot be previewed in the browser.</p>
							<a
								href={value.url}
								target="_blank"
								rel="noopener noreferrer"
								className="file-upload-preview-modal-link"
							>
								Open file
							</a>
						</div>
					)}
				</div>
			) : null}
		</Modal>
	);
};

type EmptyStateProps = {
	label: string;
	required: boolean;
	description?: string;
	heightClassName: string;
	disabled: boolean;
	multiple: boolean;
	compact: boolean;
	onClick: (event?: React.MouseEvent) => void;
};

const FileUploadEmptyState = React.memo(
	({
		// label,
		// required,
		description,
		heightClassName,
		disabled,
		multiple,
		compact = false,
		onClick,
	}: EmptyStateProps) => (
		<button
			type="button"
			disabled={disabled}
			onClick={onClick}
			className={joinClassNames(
				"file-upload-empty",
				compact && "file-upload-empty--compact",
				heightClassName,
			)}
		>
			<span className="file-upload-empty-icon">
				<Upload aria-hidden="true" />
			</span>

			<span className="file-upload-empty-copy">
				<span className="file-upload-empty-title">
					{multiple ? "Choose files" : "Choose a file"}
				</span>
				{/* Was screen-reader-only: sighted users never saw formats or limits. */}
				<span className="file-upload-empty-description">
					{description ??
						(multiple
							? "Select one or more files to upload"
							: "Select a file to upload")}
				</span>
			</span>
		</button>
	),
);

FileUploadEmptyState.displayName = "FileUploadEmptyState";
