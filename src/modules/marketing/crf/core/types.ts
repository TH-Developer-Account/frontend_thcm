// crf/core/types.ts
// CRF types + constants.
//
// The read model (ApiCrfItem / CrfDetail) and the write model (CrfItemInput /
// CrfPayload) are intentionally asymmetric: the backend stores a souvenir
// line as { sku, requestedQty, amount, title, variantTitle, imageUrl, rate }
// — a trusted display snapshot taken at request time (see
// crf.service.ts's ShopifyCrfItemInput), never re-derived from a live
// Shopify price/catalog lookup. compareAtPrice and gstRate are the one
// exception kept OUT of this snapshot — those stay display-only, backfilled
// from a live store lookup every time (see backfillSouvenirDisplayFields in
// core/mapper.ts), because they're used nowhere else as a stored fact.
// CrfLineItem (the form/cart shape) carries the richer set the UI needs;
// most of it now round-trips through the stored snapshot above, except
// compareAtPrice/gstRate/availableQty/options, which stay backfill-only.

import type { LineItemOption } from "../../shared/lineItem.types";
import type { ShopStockCheckStatus } from "../shop/types";
// Type-only — order/types.ts imports CrfShopifyItemInput from this file in
// the other direction, but since both imports are type-only (`import type`)
// they're erased before anything runs, so this isn't a runtime cycle.
// DispatchDetailsInput's canonical shape still lives in order/types.ts
// (it's the dispatch-details/order step's own concern); CrfPayload just
// needs to name it, since draft-time creation now carries it too.
import type { DispatchDetailsInput } from "../order/types";

/* ========================================================================== */
/*                                  Constants                                 */
/* ========================================================================== */

export const CRF_CATEGORIES = [
  { title: "Printed Materials", value: "PRINTED_MATERIAL" },
  { title: "Souvenirs", value: "SOUVENIR" },
  { title: "Artworks", value: "ARTWORK" },
] as const;

export type CrfCategory = (typeof CRF_CATEGORIES)[number]["value"];

/** Custom artwork request (no catalog product behind the line). */
export const CUSTOM_ARTWORK_LABEL = "Custom artwork";
/** `value` prefix of a custom line (the form needs a non-empty, unique value). */
export const CUSTOM_ARTWORK_ID_PREFIX = "custom-";

/* ========================================================================== */
/*                        Artwork request (custom) form                       */
/* ========================================================================== */

/** "Type of artwork" picked after the product on the request form. */
export const ARTWORK_TYPES = [
  {
    value: "STANDARD",
    label: "Standard artwork",
    hint: "An existing layout, filled in with this event's details.",
  },
  {
    value: "CUSTOM",
    label: "Custom artwork",
    hint: "A new design made to your brief — attach references below.",
  },
  {
    value: "LANGUAGE_VERSION",
    label: "Language version",
    hint: "An existing artwork re-made in another language.",
  },
] as const;

export type ArtworkType = (typeof ARTWORK_TYPES)[number]["value"];

export const getArtworkTypeLabel = (value?: string | null) =>
  ARTWORK_TYPES.find((type) => type.value === value)?.label ?? null;

/** Reference images a requester can attach to one artwork request. */
export const ARTWORK_ATTACHMENT_LIMITS = {
  MAX_FILES: 5,
  MAX_BYTES: 5 * 1024 * 1024, // 5 MB per image
  MAX_DESCRIPTION: 200,
  ACCEPT: ["image/jpeg", "image/png", "image/webp"],
} as const;

/**
 * One reference image. `key` is the storage key returned by the upload
 * endpoint — it is what the CRF save sends. `url` is a short-lived signed
 * link used only to show a thumbnail (never sent back).
 */
export type CrfArtworkAttachment = {
  key: string;
  fileName: string;
  sizeBytes: number;
  description: string;
  url?: string | null;
};

/* ========================================================================== */
/*                         Artwork (digital) resolution                       */
/* ========================================================================== */

/**
 * Artworks are digital deliverables, so size is a pixel resolution.
 * A preset fills width × height; "CUSTOM" lets the user type them.
 */
export const ARTWORK_RESOLUTION_PRESETS = [
  {
    value: "FHD",
    label: "Full HD · 1920 × 1080",
    hint: "16:9 · screens, LED walls",
    width: 1920,
    height: 1080,
  },
  {
    value: "UHD_4K",
    label: "4K UHD · 3840 × 2160",
    hint: "16:9 · large displays",
    width: 3840,
    height: 2160,
  },
  {
    value: "HD",
    label: "HD · 1280 × 720",
    hint: "16:9 · web, presentations",
    width: 1280,
    height: 720,
  },
  {
    value: "SQUARE",
    label: "Square · 1080 × 1080",
    hint: "1:1 · social post",
    width: 1080,
    height: 1080,
  },
  {
    value: "PORTRAIT",
    label: "Portrait · 1080 × 1350",
    hint: "4:5 · social post",
    width: 1080,
    height: 1350,
  },
  {
    value: "STORY",
    label: "Story / Reel · 1080 × 1920",
    hint: "9:16 · stories, reels",
    width: 1080,
    height: 1920,
  },
  {
    value: "A4_300",
    label: "A4 print-ready · 2480 × 3508",
    hint: "300 dpi · flyers",
    width: 2480,
    height: 3508,
  },
  {
    value: "A3_300",
    label: "A3 print-ready · 3508 × 4961",
    hint: "300 dpi · posters",
    width: 3508,
    height: 4961,
  },
  {
    value: "BANNER",
    label: "Web banner · 1584 × 396",
    hint: "4:1 · LinkedIn / site header",
    width: 1584,
    height: 396,
  },
] as const;

export const ARTWORK_CUSTOM_PRESET = "CUSTOM" as const;

export type ArtworkResolutionPreset =
  | (typeof ARTWORK_RESOLUTION_PRESETS)[number]["value"]
  | typeof ARTWORK_CUSTOM_PRESET;

/** Matches a width × height back to its preset (CUSTOM when none match). */
export const findArtworkPreset = (
  width?: number | null,
  height?: number | null,
): ArtworkResolutionPreset | undefined => {
  if (!width || !height) return undefined;
  return (
    ARTWORK_RESOLUTION_PRESETS.find(
      (preset) =>
        preset.width === Number(width) && preset.height === Number(height),
    )?.value ?? ARTWORK_CUSTOM_PRESET
  );
};

/* ========================================================================== */
/*                               Form line item                               */
/* ========================================================================== */

/**
 * One CRF line as the form/cart holds it. Extends the shared LineItemOption
 * with the per-category fields:
 *   • Souvenirs (store) — SKU identity + display fields. title/variantTitle/
 *     imageUrl/rate now round-trip through the saved CrfItem (see
 *     mapCrfLineItemsToFormItems); compareAtPrice/gstRate/availableQty/
 *     options are still display-only, backfilled from a live store lookup
 *     (see backfillSouvenirDisplayFields) and never sent back to the API.
 *     `rate`/`quantity` (via `total`) ARE sent back, as the souvenir line's
 *     `amount` audit snapshot (see buildCrfItemInput in core/mapper.ts).
 *   • Artworks — pixel resolution (preset or custom).
 *   • Printed materials — no size fields at all.
 */
export type CrfLineItem = LineItemOption & {
  /* ---- Souvenir (store) ---- */
  sku?: string | null;
  /** Shopify variant id. Known while building the cart from the live
   *  catalog; absent after reloading a saved CRF (the backend only kept
   *  the sku) — sku alone is enough to re-order or re-identify the line. */
  variantId?: string | null;
  shopifyProductId?: string | null;
  /** Persisted on the saved CrfItem — see CrfShopifyItem.variantTitle. */
  variantTitle?: string | null;
  /** Display-only — backfilled live, never persisted. */
  options?: Record<string, string>;
  /** Persisted on the saved CrfItem — see CrfShopifyItem.imageUrl. */
  imageUrl?: string | null;
  /** Display-only — backfilled live, never persisted. */
  compareAtPrice?: number | null;
  /** Display-only — backfilled live, never persisted. */
  gstRate?: number | null;
  /** Stock seen when added / at the last live lookup (not a reservation).
   *  Display-only — backfilled live, never persisted. */
  availableQty?: number | null;
  /** Result of the last pre-save stock check, or the CRF item's saved
   *  REQUESTED/OUT_OF_STOCK status after a post-approval evaluation. */
  stockStatus?: ShopStockCheckStatus | null;

  /* ---- Artwork ---- */
  resolutionPreset?: ArtworkResolutionPreset;
  /** Custom artwork request: size + description typed by the user, no catalog
   *  product. Sent as a CUSTOM_ARTWORK item (see CrfCustomArtworkItemInput). */
  isCustom?: boolean;
  /** Request form: the catalog artwork this request is based on
   *  (ProductMaster id, category ARTWORK) and its display name. */
  artworkProductId?: string | null;
  artworkProductName?: string | null;
  /** Request form: standard / custom / language version. */
  artworkType?: ArtworkType | null;
  /** Request form: reference images (max 5). */
  attachments?: CrfArtworkAttachment[];
};

/* ========================================================================== */
/*                          Read model (GET /crf/:crfId)                      */
/* ========================================================================== */

export type CrfProductRef = {
  id: string;
  name: string;
  description: string | null;
  partNumber: string | null;
  category: string;
  unitRate: string | number;
};

/** A printed-material / artwork line — backend's "CATALOG" source. */
export type CrfCatalogItem = {
  id: string;
  category: Exclude<CrfCategory, "SOUVENIR">;
  source: "CATALOG";
  productId: string;
  product: CrfProductRef | null;
  quantity: number;
  rate: number;
  amount: number;
  width: string | null;
  height: string | null;
  unit: string | null;
};

/**
 * A souvenir line — backend's "SHOPIFY" source. `amount`/`rate`/`title`/
 * `variantTitle`/`imageUrl` are a client-supplied display/audit snapshot of
 * what the line looked like at request time (never re-derived from a live
 * Shopify price or catalog lookup — see schema.prisma's CrfItem doc
 * comment). All are `null` on a line saved before these fields existed.
 */
export type CrfShopifyItem = {
  id: string;
  category: "SOUVENIR";
  source: "SHOPIFY";
  sku: string;
  requestedQty: number;
  amount: number | null;
  /** Unit price snapshot — same column CATALOG lines use for `rate`. */
  rate: number | null;
  title: string | null;
  variantTitle: string | null;
  imageUrl: string | null;
  /** Set by the post-approval stock evaluation; REQUESTED until then. */
  status: "REQUESTED" | "OUT_OF_STOCK" | "REMOVED" | "ORDERED" | "DEBITED";
};

/** A custom artwork line — backend's "CUSTOM" source. Unpriced (rate/amount 0). */
export type CrfCustomArtworkItem = {
  id: string;
  category: "ARTWORK";
  source: "CUSTOM";
  quantity: number;
  rate: number;
  amount: number;
  /** The requester's label for this artwork. */
  title: string | null;
  description: string | null;
  width: string | null;
  height: string | null;
  unit: string | null;
  /** Request form fields — null on a request saved before the form existed. */
  productId?: string | null;
  productName?: string | null;
  artworkType?: string | null;
  attachments?: Array<{
    key: string;
    fileName: string;
    sizeBytes: number;
    description: string | null;
    /** Signed, short-lived. */
    url: string | null;
  }>;
};

export type ApiCrfItem = CrfCatalogItem | CrfShopifyItem | CrfCustomArtworkItem;

export type CrfStatus =
  | "OPEN"
  | "APPROVED"
  | "STOCK_SHORTFALL"
  // The post-approval Shopify stock check couldn't reach the store (THCM
  // Shop down/unreachable) — the CRF never made it to APPROVED/
  // STOCK_SHORTFALL. Distinct from ORDER_FAILED: this is a failure to
  // CHECK stock, not a failure to PLACE an already-confirmed order.
  // Mirrors ORDER_FAILED's retry shape exactly (see CrfPermissions.canRetryStockCheck).
  | "STOCK_CHECK_FAILED"
  | "ORDER_FAILED"
  | "ORDERED"
  | "CLOSED";

export type CrfOrderLineRecord = {
  sku: string;
  title: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

/** GET /crf/:crfId → data.order, once an order has been placed. */
export type ApiCrfOrder = {
  id: string;
  crfId: string;
  shopifyOrderId: string;
  totalPrice: number;
  debitNoteAmount: number | null;
  status: "ACTIVE" | "ORDERED" | "CANCELLED";
  placedAt?: string;
  lines: CrfOrderLineRecord[];
  // Set once THCM's Shopify tracking webhook fires (see crfOrder.service.ts's
  // recordShopifyTracking on the backend / CrfOrder.trackingNumber,
  // trackingUrl in schema.prisma) — absent until then, same as every other
  // post-placement field here.
  trackingNumber?: string | null;
  trackingUrl?: string | null;
};

/**
 * What the backend's computeCrfPermissions returns, so the frontend never
 * re-derives "can I act on this CRF" from status/ownership itself. Verified
 * directly against crfAccess.helper.ts's CrfPermissions — field names and
 * meaning match exactly, including which statuses gate each flag there.
 *
 * canMarkItemDelivered exists on the backend type but has no endpoint or UI
 * behind it yet (deferred — manual PM/ARTWORK delivery tracking); kept here
 * since the field is real and will start arriving on every CRF response,
 * just unused by the frontend for now.
 */
export type CrfPermissions = {
  canEditLines: boolean; // full line replace — OPEN only, owner
  canSwapSouvenirLines: boolean; // souvenir-only edit — STOCK_SHORTFALL, owner
  canEditDispatchDetails: boolean; // recipient + addresses — APPROVED/STOCK_SHORTFALL/ORDER_FAILED, owner
  canPlaceOrder: boolean; // APPROVED/STOCK_SHORTFALL, owner
  canRetryOrder: boolean; // ORDER_FAILED — owner or admin
  // STOCK_CHECK_FAILED — the post-approval Shopify stock check couldn't
  // reach the store. Mirrors canRetryOrder exactly: same audience (owner
  // or admin), same shape, just a different failure point in the
  // pipeline (checking stock vs. placing the order). Deliberately NOT
  // folded into canEditDispatchDetails — a stock-check failure has
  // nothing to do with the recipient/address, so the dispatch form stays
  // gated to its existing statuses.
  canRetryStockCheck: boolean; // STOCK_CHECK_FAILED — owner or admin
  canCancelOrder: boolean; // ORDERED — owner or admin
  canMarkItemDelivered: boolean; // deferred — no endpoint/UI yet
  canView: boolean;
};

/** GET /crf/:crfId → data. */
export type CrfDetail = {
  id: string;
  epcId: string;
  status: CrfStatus;
  souvenirTotalAtApproval: number | null;
  shortfallAmount: number | null;

  /* Saved dispatch details (null until saved). */
  recipientType?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  recipientEmail?: string | null;
  recipientOrganisation?: string | null;
  recipientUserId?: string | null;
  recipientContactId?: string | null;
  deliveryInstructions?: string | null;
  requiredByDate?: string | null;
  addressCompany?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  addressLandmark?: string | null;
  addressCity?: string | null;
  addressDistrict?: string | null;
  addressState?: string | null;
  addressPincode?: string | null;
  addressCountry?: string | null;
  addressGstin?: string | null;

  items: ApiCrfItem[];
  order: ApiCrfOrder | null;
  permissions: CrfPermissions;
};

/* ========================================================================== */
/*                       Write model (POST/PUT /crf)                          */
/* ========================================================================== */

/** Printed material / artwork line — matches backend's CatalogCrfItemInput. */
export type CrfCatalogItemInput = {
  productId: string;
  quantity: number;
  width?: string;
  height?: string;
  unit?: string;
};

/**
 * Souvenir line — matches backend's ShopifyCrfItemInput exactly. `amount` is
 * the client's own price × requestedQty at submission time; `rate` is the
 * unit price alone; `title`/`variantTitle`/`imageUrl` are the display
 * snapshot. All trusted as-is by the backend and kept only as an audit/
 * display snapshot — see buildCrfItemInput in core/mapper.ts for where they
 * come from.
 */
export type CrfShopifyItemInput = {
  sku: string;
  requestedQty: number;
  amount: number;
  title?: string;
  variantTitle?: string;
  imageUrl?: string;
  rate: number;
};

/** Custom artwork line — matches backend's CustomArtworkCrfItemInput. */
export type CrfCustomArtworkItemInput = {
  kind: "CUSTOM_ARTWORK";
  quantity: number;
  width: string;
  height: string;
  unit: string;
  description: string;
  /** Label typed by the requester (stored as the line's title). */
  title: string;
  /** Catalog artwork the request is based on. */
  productId?: string;
  artworkType?: ArtworkType;
  attachments?: Array<{
    key: string;
    fileName: string;
    sizeBytes: number;
    description?: string;
  }>;
};

/** POST /crf/artwork-attachments → data. */
export type CrfArtworkUpload = {
  key: string;
  fileName: string;
  sizeBytes: number;
  url: string | null;
};

export type CrfItemInput =
  | CrfCatalogItemInput
  | CrfShopifyItemInput
  | CrfCustomArtworkItemInput;

/**
 * POST /crf, PUT /crf/:crfId body.
 *
 * `dispatchDetails` is the recipient + shipping address, now capturable at
 * draft time (alongside the line items) instead of only after EPC approval
 * — see crf.services.ts's header comment on the backend for why. Required
 * by the backend only when `items` includes at least one SOUVENIR or
 * PRINTED_MATERIAL line and the CRF doesn't already have dispatch details
 * saved from an earlier save; optional and freely overwritable otherwise,
 * for as long as the CRF is OPEN (useCrfForm's requiresShipping / dispatch
 * step enforces the same rule client-side so the user never hits that 400
 * as a surprise).
 *
 * NOTE: as of this change, the backend side of that rule (crf.services.ts)
 * has not yet been updated to include PRINTED_MATERIAL — only the frontend
 * requirement has. Until the backend catches up, a printed-material-only
 * CRF will have its shipping address collected and sent, but the backend
 * won't yet enforce it as required if it's missing.
 */
export type CrfPayload = {
  epcId: string;
  items: CrfItemInput[];
  dispatchDetails?: DispatchDetailsInput;
};
