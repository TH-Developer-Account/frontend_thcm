import type { LineItemOption } from "../../types/epc.types";
import type {
  EpfCreatePayload,
  EpfFormValues,
  EpfLineItemPayload,
  EpfStatus,
  EpfUpdatePayload,
} from "../../types/epf.types";

import { calculateBudgetShares, toNumberOrNull } from "./epf.calculations";

type BuildEpfPayloadArgs = {
  values: EpfFormValues;
  status: EpfStatus;
  epcId: string;
  crfId?: string | null;
  eventCost: number;
  costItems: LineItemOption[];
};

export const buildLineItemPayload = (
  items: LineItemOption[],
  extraPayload: Record<string, unknown>,
) => {
  return {
    ...extraPayload,
    lineItems: items.map(
      (item): EpfLineItemPayload => ({
        productId: item.value,
        quantity: Number(item.quantity) || 1,
        description: item.description || undefined,
        amount: item.rate,
        category: "EVENT_OVERHEAD",

        // Only set once POST /epf/line-item/attachment has actually
        // uploaded the file (LineItemTable's onUploadAttachment) —
        // undefined here means "no attachment", same as omitting the
        // field entirely (epf.controller.ts treats both the same way).
        // The file name is only sent together with its S3 key.
        attachmentS3Key: item.quotationS3Key || undefined,
        attachmentFileName: item.quotationS3Key
          ? (item.quotationFileName ?? undefined)
          : undefined,
      }),
    ),
  };
};

export const prepareEpfBasePayload = ({
  values,
  status,
  epcId,
  eventCost,
}: Omit<BuildEpfPayloadArgs, "costItems">): Omit<
  EpfCreatePayload,
  "lineItems"
> => {
  const budgetValues = calculateBudgetShares(values, eventCost);

  return {
    epcId,
    status,

    externalParticipants: toNumberOrNull(values.externalParticipants),
    internalParticipants: toNumberOrNull(values.internalParticipants),
    eventBudget: toNumberOrNull(budgetValues.eventBudget),
    annualBudget: toNumberOrNull(values.annualBudget),
    availableBudget: toNumberOrNull(values.availableBudget),

    dealerName: values.dealerName || "",
    dealerPercent: toNumberOrNull(budgetValues.dealerPercent),
    dealerShare: toNumberOrNull(budgetValues.dealerShare),

    // Previously computed by calculateBudgetShares but never forwarded
    // here — EPF.tataHitachiPoAmount is what EPC approval's budget
    // commit actually reads (crfOrder.service.ts's runEpcBudgetCommit),
    // so omitting these meant every EPC committed nothing against its
    // budget on approval, however far along the workflow it got.
    tataHitachiPercent: toNumberOrNull(budgetValues.tataHitachiPercent),
    tataHitachiShare: toNumberOrNull(budgetValues.tataHitachiShare),
    tataHitachiPoAmount: toNumberOrNull(budgetValues.tataHitachiPoAmount),

    // What the dealer owes THCM when the CRF total runs past THCM's own
    // share — see calculateBudgetShares in epf.calculations.ts.
    dealerDebitAmount: toNumberOrNull(budgetValues.dealerDebitAmount),
  };
};

export const buildEpfCreatePayload = (
  args: BuildEpfPayloadArgs,
): EpfCreatePayload => {
  const basePayload = prepareEpfBasePayload(args);
  const lineItemPayload = buildLineItemPayload(args.costItems, {
    epcId: args.epcId,
  });

  return {
    ...basePayload,
    lineItems: lineItemPayload.lineItems,
  };
};

export const buildEpfUpdatePayload = (
  args: BuildEpfPayloadArgs,
): EpfUpdatePayload => {
  const createPayload = buildEpfCreatePayload(args);

  const { epcId, crfId, ...updatePayload } = createPayload;

  void epcId;
  void crfId;

  return updatePayload;
};

// FUTURE: Uncomment/use this when backend supports multipart quotation upload.
// Currently EPF backend only accepts JSON, so this function should NOT be used.
// export const buildEpfFormData = (args: BuildEpfPayloadArgs) => {
// 	const basePayload = prepareEpfBasePayload(args);
// 	const formData = new FormData();
//
// 	Object.entries(basePayload).forEach(([key, value]) => {
// 		if (value !== undefined && value !== null) {
// 			formData.append(key, String(value));
// 		}
// 	});
//
// 	args.costItems.forEach((item, index) => {
// 		formData.append(`lineItems[${index}][productId]`, item.value);
// 		formData.append(
// 			`lineItems[${index}][quantity]`,
// 			String(Number(item.quantity) || 1),
// 		);
//
// 		if (item.description) {
// 			formData.append(`lineItems[${index}][description]`, item.description);
// 		}
//
// 		if (item.rate !== undefined) {
// 			formData.append(`lineItems[${index}][amount]`, String(item.rate));
// 		}
//
// 		formData.append(`lineItems[${index}][category]`, "EVENT_OVERHEAD");
//
// 		if (item.quotationFile) {
// 			formData.append(`lineItems[${index}][quotation]`, item.quotationFile);
// 		}
// 	});
//
// 	return formData;
// };
