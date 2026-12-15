import { Send } from "lucide-react";

import Button from "../../../components/common/Button";
import { Alert } from "../../../components/common/Alert";
import { Modal } from "../../../components/common/Modal";

import {
	financialYearLabel,
	useInitiateAll,
} from "../hooks/useMedicalEnrollment";

type Props = {
	open: boolean;
	financialYear: number | null;
	onClose: () => void;
	/** Opens the "Needs fixing" tab. */
	onShowNeedsFixing: () => void;
};

/**
 * Starts every claim that is ready (no claim yet, email and mobile present)
 * as a background job and shows its progress. Retirees who already have a
 * claim are skipped, so running it twice never sends a second link.
 */
export default function InitiateAllDialog({
	open,
	financialYear,
	onClose,
	onShowNeedsFixing,
}: Props) {
	const all = useInitiateAll(financialYear, open);
	const { preview, progress } = all;

	const close = () => {
		if (all.isStarting || all.isRunning) return;
		all.reset();
		onClose();
	};

	const percent =
		progress && progress.totalRows > 0
			? Math.min(
					100,
					Math.round(
						((progress.processedRows + progress.failedRows) / progress.totalRows) * 100,
					),
				)
			: 0;

	return (
		<Modal
			open={open}
			onClose={close}
			size="md"
			title={`Initiate all${financialYear ? ` · FY ${financialYearLabel(financialYear)}` : ""}`}
			description="Sends a claim link to every retiree who is ready."
			closeOnOverlayClick={false}
			footer_actions={
				<div className="flex items-center justify-end gap-2">
					<Button
						type="button"
						text={all.isFinished ? "Close" : "Cancel"}
						size="sm"
						appearance="standard"
						variant="outline"
						disabled={all.isStarting || all.isRunning}
						onClick={close}
					/>
					{!progress ? (
						<Button
							type="button"
							text={
								all.isStarting
									? "Starting..."
									: `Initiate ${preview?.ready ?? 0} claim${preview?.ready === 1 ? "" : "s"}`
							}
							Icon={Send}
							iconPosition="left"
							size="sm"
							appearance="standard"
							variant="brand"
							disabled={!preview || preview.ready === 0 || all.isStarting}
							onClick={all.start}
						/>
					) : null}
				</div>
			}
		>
			<div className="flex flex-col gap-3 text-sm" aria-live="polite">
				{all.isPreviewLoading ? <p role="status">Counting…</p> : null}
				{all.previewError ? (
					<Alert type="banner" variant="error" title="Could not load counts" description={all.previewError} />
				) : null}

				{preview && !progress ? (
					<>
						<dl className="grid grid-cols-2 gap-2">
							<div className="rounded-lg border border-zinc-200 p-3">
								<dt className="text-xs text-zinc-500">Ready to initiate</dt>
								<dd className="text-xl font-semibold text-green-700">{preview.ready}</dd>
							</div>
							<div className="rounded-lg border border-zinc-200 p-3">
								<dt className="text-xs text-zinc-500">Already have a claim</dt>
								<dd className="text-xl font-semibold">{preview.alreadyInitiated}</dd>
							</div>
						</dl>
						{preview.missingContact > 0 ? (
							<Alert
								type="banner"
								variant="warning"
								title={`${preview.missingContact} retiree${preview.missingContact === 1 ? "" : "s"} cannot be initiated`}
								description="Their email or mobile is missing. They are skipped. Add the details and initiate them one by one."
								primaryAction={{
									label: "Show them",
									onClick: () => {
										all.reset();
										onShowNeedsFixing();
									},
								}}
							/>
						) : null}
						{preview.ready === 0 ? (
							<p className="text-zinc-600">Nobody is ready right now.</p>
						) : (
							<p className="text-zinc-600">
								Each of the {preview.ready} gets an email with their claim link. This runs in the background; you can see progress here.
							</p>
						)}
					</>
				) : null}

				{progress ? (
					<div className="flex flex-col gap-2">
						<div
							role="progressbar"
							aria-valuemin={0}
							aria-valuemax={100}
							aria-valuenow={percent}
							className="h-2 w-full overflow-hidden rounded-full bg-zinc-200"
						>
							<div className="h-full bg-green-600 transition-all" style={{ width: `${percent}%` }} />
						</div>
						<p>
							{progress.processedRows} of {progress.totalRows} done
							{progress.failedRows ? `, ${progress.failedRows} failed` : ""}
						</p>
						{progress.status === "completed" ? (
							<Alert type="banner" variant="success" title="Finished" />
						) : null}
						{progress.status === "failed" ? (
							<Alert
								type="banner"
								variant="error"
								title="The batch stopped"
								description={
									progress.failedReason ??
									"Check the list and run it again; people who already have a claim are skipped."
								}
							/>
						) : null}
						{progress.errors.length > 0 ? (
							<ul className="max-h-40 list-disc overflow-auto pl-5 text-xs text-red-700">
								{progress.errors.slice(0, 50).map((error, index) => (
									<li key={`${error.row ?? index}-${error.message}`}>
										{error.row ? `Row ${error.row}: ` : ""}
										{error.message}
									</li>
								))}
							</ul>
						) : null}
					</div>
				) : null}
			</div>
		</Modal>
	);
}
