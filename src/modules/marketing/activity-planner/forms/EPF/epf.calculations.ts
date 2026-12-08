import type { LineItemOption } from "../../types/epc.types";
import type { EpfFormValues } from "../../types/epf.types";

const toNumber = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const toNumberOrNull = (value: unknown) => {
  if (value === "" || value === null || value === undefined) return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const calculateParticipantsTotal = (
  externalParticipants: unknown,
  internalParticipants: unknown,
) => {
  return toNumber(externalParticipants) + toNumber(internalParticipants);
};

export const calculateLineItemsTotal = (items: LineItemOption[] = []) => {
  return items.reduce((sum, item) => {
    const quantity = toNumber(item.quantity);
    const rate = toNumber(item.rate);
    const total = toNumber((item as any).total);

    return sum + (total || quantity * rate);
  }, 0);
};

export const getTotalLineItemAmount = calculateLineItemsTotal;

export const calculateBudgetShares = (
  values: EpfFormValues,
  eventCost: number,
) => {
  const eventBudget = toNumber(eventCost);

  const dealerPercent = Math.min(
    100,
    Math.max(0, toNumber(values.dealerPercent)),
  );

  const tataHitachiPercent = 100 - dealerPercent;

  const dealerShare = Number(((eventBudget * dealerPercent) / 100).toFixed(2));

  // THCM's raw split of the total event cost (EPF + CRF) — unchanged by
  // the CRF deduction below. This is the figure workflow-template
  // matching is scoped to (see useEpfForm.ts's handleSubmit), since the
  // approval tier should reflect THCM's full exposure, not just the
  // cash portion of it.
  const tataHitachiShare = Number(
    ((eventBudget * tataHitachiPercent) / 100).toFixed(2),
  );

  // THCM's actual cash commitment: its share, net of whatever it's
  // covering via the CRF (souvenirs/printed material) instead of cash.
  // This — not tataHitachiShare — is what EPC approval commits against
  // the budget (see crfOrder.service.ts's runEpcBudgetCommit, which reads
  // EPF.tataHitachiPoAmount). Clamped at 0: a CRF total bigger than
  // THCM's own share no longer makes this negative — the excess is
  // instead recorded as dealerDebitAmount below (what the dealer owes
  // THCM for fronting CRF goods/services beyond THCM's own cash share).
  const crfTotal = toNumber(values.crfTotal);
  const tataHitachiPoAmount = Number(
    Math.max(0, tataHitachiShare - crfTotal).toFixed(2),
  );

  // The flip side of tataHitachiPoAmount above: when the CRF total runs
  // past THCM's own share, THCM has fronted more CRF value than its cash
  // share covers, and the dealer owes THCM the difference. Exactly one
  // of tataHitachiPoAmount / dealerDebitAmount is ever nonzero for a
  // given EPF — these are the two clamped branches of the same split.
  const dealerDebitAmount = Number(
    Math.max(0, crfTotal - tataHitachiShare).toFixed(2),
  );

  return {
    eventBudget,
    dealerPercent,
    tataHitachiPercent,
    dealerShare,
    tataHitachiShare,
    tataHitachiPoAmount,
    dealerDebitAmount,
  };
};

export const EPF_QUOTATION_THRESHOLD = 25_000;
export const EPF_OVERHEAD_CATEGORY = "EVENT_OVERHEAD";

const hasLineItemQuotation = (item: LineItemOption): boolean => {
  return Boolean(
    item.quotationFile || item.quotationFileUrl || item.quotationFileName,
  );
};

export const getOverheadItemsMissingQuotation = (
  items: LineItemOption[],
): LineItemOption[] => {
  return items.filter((item) => {
    const category = item.category ?? EPF_OVERHEAD_CATEGORY;

    if (category !== EPF_OVERHEAD_CATEGORY) {
      return false;
    }

    const lineItemTotal = Number(item.rate || 0) * Number(item.quantity || 0);

    return (
      lineItemTotal > EPF_QUOTATION_THRESHOLD && !hasLineItemQuotation(item)
    );
  });
};
