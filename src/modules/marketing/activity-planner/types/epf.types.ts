import type { EpcDetailCrf, EpcDetailEpf } from "./epc.types";

export type EpfStatus = "DRAFT" | "SUBMITTED";

export type EpfDetailResponse = EpcDetailEpf;
export type EpfCrfData = EpcDetailCrf | null | undefined;

export type EpfProduct = {
  id: string;
  productType?: "EPF" | "CRF";
  category?: string;
  partNumber?: string;
  name: string;
  description?: string | null;
  unitRate?: string | number;
  isActive?: boolean;
};

export type EpfFormValues = {
  externalParticipants: number | string;
  internalParticipants: number | string;
  totalParticipants: number | string;

  crfTotal: number | string;
  eventBudget: number | string;
  annualBudget: number | string;
  availableBudget: number | string;
  allotedBudget: number | string;

  dealerName: string;
  dealerPercent: number | string;
  dealerShare: number | string;

  tataHitachiPercent: number | string;
  tataHitachiShare: number | string;
  tataHitachiPoAmount: number | string;

  // What the dealer owes Tata Hitachi when the CRF total runs past
  // Tata Hitachi's own share of the event budget. Mirrors
  // tataHitachiPoAmount — see epf.calculations.ts's calculateBudgetShares,
  // where exactly one of the two is ever nonzero.
  dealerDebitAmount: number | string;
};

export type EpfLineItemPayload = {
  productId: string;
  quantity: number;
  amount?: number;
  total?: number;
  description?: string;
  category?: "EVENT_OVERHEAD";

  // Optional — set only when the proposer uploaded a file via
  // POST /epf/line-item/attachment first (see LineItemTable's
  // onUploadAttachment prop / epf.payload.ts's buildLineItemPayload).
  attachmentS3Key?: string;
  attachmentFileName?: string;
};

export type EpfCreatePayload = {
  epcId: string;
  status: EpfStatus;

  externalParticipants: number | null;
  internalParticipants: number | null;
  eventBudget: number | null;
  annualBudget: number | null;
  availableBudget: number | null;
  dealerName: string;
  dealerPercent: number | null;
  dealerShare: number | null;

  // Keep these optional because we are not sending them now.
  crfId?: string;
  totalParticipants?: number;
  crfTotal?: number | null;
  allotedBudget?: number | null;
  tataHitachiPercent?: number | null;
  tataHitachiShare?: number | null;
  tataHitachiPoAmount?: number | null;
  dealerDebitAmount?: number | null;

  lineItems: EpfLineItemPayload[];
};

export type EpfUpdatePayload = Omit<EpfCreatePayload, "epcId" | "crfId">;

export type BudgetItem = {
  label: string;
  value: number | string;
};

export type ShareInfo = {
  dealerName: string;
  tataHitachiPoAmount: number;
  dealerPercent: number;
  dealerShare: number;
  tataHitachiPercent: number;
  tataHitachiShare: number;
  eventBudget?: number;
};
