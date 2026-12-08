// crf/core/useCrfForm.ts
// CRF form controller. Owns the cart (CrfLineItem[]), the active tab and
// the validation state; <CrfForm /> / <CrfCatalog /> just render it.
//
// Tabs work as steps:  Printed Materials → Souvenirs → Artworks [→ Shipping]
//   • "Save & Next" checks ONLY the active tab's lines and moves to the next
//     tab. Nothing is sent to the API. An empty tab is allowed (a CRF does
//     not need every category).
//   • The Shipping step only exists when the cart has at least one line that
//     actually gets physically delivered somewhere — SOUVENIR (Shopify) or
//     PRINTED_MATERIAL (sent to the dealer/venue by the marketing team).
//     Artwork-only CRFs have nothing to ship (artworks are a digital
//     deliverable) — see requiresShipping below. Reaching the Shipping step
//     from the last category tab, and submitting from it, both go through
//     handleSaveAndNext / handleSubmit same as the category tabs; CrfForm
//     tells the two apart only by which one isFinalStep points at.
//   • The last real step's save checks the whole CRF (at least one item,
//     every line valid, and — only when requiresShipping — the shipping
//     form) and creates / updates it. If a line in another tab is invalid,
//     the form jumps to that tab (and off the shipping step, if it was
//     showing it). The parent's `onSuccess` then moves the flow on (e.g. to
//     EPF).
//
// Errors are shown per tab: only for tabs the user has already saved, and
// they re-check live as the cart changes. After the final save, all errors
// are shown.
//
// Souvenirs come from the store, so the final save first re-checks live stock
// (POST /crf-shop/stock-check — a check, never a reservation). Lines whose
// stock dropped get the fresh availability, the schema flags them, and the
// form jumps to the Souvenirs tab instead of saving.
//
// Dispatch details (recipient + shipping address) used to be captured only
// after EPC approval. They now have to exist by the time a souvenir or
// printed-material line is saved — see crf.services.ts's header comment on
// the backend for why — so this hook owns a second, smaller form for them (the same
// values/errors/setField shape crf/order's useCrfOrder already uses, reused
// via order/schema.ts's validateDispatchForm / getDispatchFormValuesFromCrf
// rather than re-implemented here).
//
// Edit mode: a saved souvenir line carries { sku, requestedQty, amount,
// status } (see crf.types.ts) — amount but no display fields. Once
// mapCrfLineItemsToFormItems has produced the bare lines, a live catalog
// lookup for exactly those SKUs (useSouvenirStockBySkusQuery) backfills
// title/image/price/GST, applied once via backfillSouvenirDisplayFields.
// That backfill isn't a user edit, so the "is this tab dirty" baseline
// moves forward with it (initialCostItemsRef).

import React from "react";

import { useToast } from "../../../../context/Auth/AuthContext";
import type { GroupedOption } from "../../shared/lineItem.types";
import {
  useSouvenirStockBySkusQuery,
  useStockCheckMutation,
} from "../shop/api";
import {
  useCreateCrfMutation,
  useCrfProductsQuery,
  useUpdateCrfMutation,
} from "./api";
import {
  backfillSouvenirDisplayFields,
  buildCrfPayload,
  groupProductsByCategory,
  mapCrfLineItemsToFormItems,
} from "./mapper";
import {
  EMPTY_CRF_ERRORS,
  filterCrfErrorsByCategory,
  getFirstCrfErrorMessage,
  getFirstInvalidCategory,
  hasCrfErrors,
  validateCrfForm,
  type CrfFormErrors,
} from "./schema";
import {
  CRF_CATEGORIES,
  type CrfCategory,
  type CrfDetail,
  type CrfLineItem,
} from "./types";
import {
  getDefaultDispatchFormValues,
  getDispatchFormValuesFromCrf,
  validateDispatchForm,
} from "../order/schema";
import type {
  CrfDispatchFormErrors,
  CrfDispatchFormField,
  CrfDispatchFormValues,
  DispatchDetailsInput,
} from "../order/types";

export type CrfFormProps = {
  /** Parent EPC the CRF belongs to (sent in the payload). */
  epcId: string;
  /** Existing CRF → edit mode. Omit / null → create mode. */
  initialData?: CrfDetail | null;
  /** Called after a successful save. The parent refreshes its own data here. */
  onSuccess: (saved?: unknown) => void | Promise<void>;
  onCancel?: () => void;
  /** Overrides the LAST tab's save label (e.g. "Save & Next" inside the wizard). */
  submitLabel?: string;
};

type CategoryStep = (typeof CRF_CATEGORIES)[number];

type UseCrfFormResult = {
  costItems: CrfLineItem[];
  setCostItems: React.Dispatch<React.SetStateAction<CrfLineItem[]>>;
  options: GroupedOption[];
  errors: CrfFormErrors;
  loading: boolean;
  submitting: boolean;
  isEditMode: boolean;
  isDirty: boolean;

  /* --------------------------- Tab steps --------------------------- */
  steps: readonly CategoryStep[];
  activeCategory: CrfCategory;
  setActiveCategory: (category: CrfCategory) => void;
  stepIndex: number;
  isFirstStep: boolean;
  isLastStep: boolean;

  /* --------------------------- Shipping step ------------------------ */
  /** Whether the cart currently has any line that needs a shipping address
   *  — SOUVENIR or PRINTED_MATERIAL (not ARTWORK, a digital deliverable).
   *  The Shipping step only exists (and is only required) when this is true. */
  requiresShipping: boolean;
  /** True once the user has moved past the last category tab onto the
   *  Shipping step. Only ever true when requiresShipping is. */
  onShippingStep: boolean;
  /** True when the primary footer button should submit (create/update the
   *  CRF) rather than advance to the next tab/step. */
  isFinalStep: boolean;
  dispatchValues: CrfDispatchFormValues;
  dispatchErrors: CrfDispatchFormErrors;
  setDispatchField: <K extends CrfDispatchFormField>(
    field: K,
    value: CrfDispatchFormValues[K],
  ) => void;

  /** Jumps straight to a category tab (e.g. clicking a tab directly),
   *  leaving the Shipping step if it was showing — unlike setActiveCategory
   *  alone, which would leave onShippingStep stuck true. */
  goToCategory: (category: CrfCategory) => void;
  /** Jumps straight to the Shipping step (e.g. clicking its tab directly).
   *  No-op when requiresShipping is false — the tab that calls this is
   *  itself only rendered when there's something to ship. */
  goToShipping: () => void;
  /** Back one tab/step (no validation). */
  handleBack: () => void;
  /** Validates the active tab, then goes to the next tab or (from the last
   *  tab, when requiresShipping) the Shipping step. */
  handleSaveAndNext: () => void;
  /** Final step: validates everything (incl. shipping, when required) and
   *  creates / updates the CRF. */
  handleSubmit: () => Promise<void>;
  /** Resets only the active tab to its initial lines. */
  handleReset: () => void;
};

const STEPS = CRF_CATEGORIES;
const SOUVENIR: CrfCategory = "SOUVENIR";
const PRINTED_MATERIAL: CrfCategory = "PRINTED_MATERIAL";

/** Categories that get physically delivered somewhere, and so need a
 *  shipping address — everything except ARTWORK (a digital deliverable).
 *  A plain `===` check (not `.includes`) because CrfLineItem.category is
 *  `string | undefined`, which widens fine against a single CrfCategory
 *  comparison but not against Array<CrfCategory>.includes()'s stricter
 *  parameter type. */
const isShippableCategory = (category: string | undefined): boolean =>
  category === SOUVENIR || category === PRINTED_MATERIAL;

export function useCrfForm({
  epcId,
  initialData,
  onSuccess,
}: CrfFormProps): UseCrfFormResult {
  const { showToast } = useToast();

  const crfId = initialData?.id ?? null;
  const isEditMode = Boolean(crfId);

  const createCrfMutation = useCreateCrfMutation();
  const updateCrfMutation = useUpdateCrfMutation();
  const stockCheckMutation = useStockCheckMutation();
  const productsQuery = useCrfProductsQuery();

  const initialCostItems = React.useMemo(
    () => mapCrfLineItemsToFormItems(initialData?.items ?? []),
    [initialData],
  );

  const [costItems, setCostItems] =
    React.useState<CrfLineItem[]>(initialCostItems);

  // Moves forward with the one-time souvenir backfill below, so that
  // backfill isn't itself mistaken for a user edit by isDirty.
  const initialCostItemsRef = React.useRef(initialCostItems);

  /* --------------------- Souvenir display backfill ----------------------- */

  const souvenirSkus = React.useMemo(
    () =>
      (initialData?.items ?? [])
        .filter((item) => item.source === "SHOPIFY")
        .map((item) => item.sku),
    [initialData],
  );

  const souvenirBackfillQuery = useSouvenirStockBySkusQuery(
    souvenirSkus,
    souvenirSkus.length > 0,
  );

  const backfillAppliedRef = React.useRef(false);
  React.useEffect(() => {
    if (!souvenirBackfillQuery.data || backfillAppliedRef.current) return;
    backfillAppliedRef.current = true;

    setCostItems((previous) => {
      const next = backfillSouvenirDisplayFields(
        previous,
        souvenirBackfillQuery.data.data,
      );
      initialCostItemsRef.current = next;
      return next;
    });
  }, [souvenirBackfillQuery.data]);

  /* ------------------------------ Tab state ------------------------------ */

  const [activeCategory, setActiveCategory] = React.useState<CrfCategory>(
    STEPS[0].value,
  );
  /** Tabs whose "Save & Next" was clicked → their errors are visible. */
  const [checkedCategories, setCheckedCategories] = React.useState<
    CrfCategory[]
  >([]);
  /** Set by the final save → every error (incl. CRF-level) is visible. */
  const [finalAttempted, setFinalAttempted] = React.useState(false);

  const stepIndex = Math.max(
    0,
    STEPS.findIndex((step) => step.value === activeCategory),
  );
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === STEPS.length - 1;

  const markChecked = React.useCallback((category: CrfCategory) => {
    setCheckedCategories((previous) =>
      previous.includes(category) ? previous : [...previous, category],
    );
  }, []);

  /* ----------------------------- Shipping step ---------------------------- */

  const requiresShipping = React.useMemo(
    () => costItems.some((item) => isShippableCategory(item.category)),
    [costItems],
  );

  const [onShippingStep, setOnShippingStep] = React.useState(false);
  const isFinalStep = onShippingStep || (isLastStep && !requiresShipping);

  // Every shippable line removed (e.g. Reset on the Souvenirs/Printed
  // Materials tab) while the user was already on the Shipping step — there's
  // nothing to ship anymore, so drop back to the catalog rather than leaving
  // an orphaned step showing.
  React.useEffect(() => {
    if (onShippingStep && !requiresShipping) setOnShippingStep(false);
  }, [requiresShipping, onShippingStep]);

  const [dispatchValues, setDispatchValues] =
    React.useState<CrfDispatchFormValues>(() =>
      getDispatchFormValuesFromCrf(initialData),
    );
  const [dispatchErrors, setDispatchErrors] =
    React.useState<CrfDispatchFormErrors>({});

  const setDispatchField = React.useCallback(
    <K extends CrfDispatchFormField>(
      field: K,
      value: CrfDispatchFormValues[K],
    ) => {
      setDispatchValues((previous) => ({ ...previous, [field]: value }));
      setDispatchErrors((previous) =>
        previous[field] ? { ...previous, [field]: undefined } : previous,
      );
    },
    [],
  );

  /* ------------------------------ Derived -------------------------------- */

  const options = React.useMemo(
    () => groupProductsByCategory(productsQuery.data ?? []),
    [productsQuery.data],
  );

  // Cheap (≤100 lines), so it runs on every cart change instead of an effect.
  const validation = React.useMemo(
    () => validateCrfForm({ epcId, lineItems: costItems }),
    [costItems, epcId],
  );

  // Only reveal errors for tabs the user has already tried to save.
  const errors = React.useMemo<CrfFormErrors>(() => {
    if (finalAttempted) return validation.errors;
    if (checkedCategories.length === 0) return EMPTY_CRF_ERRORS;
    return filterCrfErrorsByCategory(
      validation.errors,
      costItems,
      checkedCategories,
    );
  }, [checkedCategories, costItems, finalAttempted, validation.errors]);

  const submitting =
    createCrfMutation.isPending ||
    updateCrfMutation.isPending ||
    stockCheckMutation.isPending;
  const loading =
    productsQuery.isLoading ||
    (souvenirSkus.length > 0 && souvenirBackfillQuery.isLoading);
  const isDirty = costItems !== initialCostItemsRef.current;

  /* ------------------------------ Actions -------------------------------- */

  const showFixToast = React.useCallback(
    (tabErrors: CrfFormErrors) => {
      showToast({
        type: "error",
        title: "Please fix the CRF",
        description:
          getFirstCrfErrorMessage(tabErrors, costItems) ??
          "Some CRF items are invalid.",
      });
    },
    [costItems, showToast],
  );

  const goToCategory = React.useCallback((category: CrfCategory) => {
    setOnShippingStep(false);
    setActiveCategory(category);
  }, []);

  const goToShipping = React.useCallback(() => {
    if (requiresShipping) setOnShippingStep(true);
  }, [requiresShipping]);

  const handleBack = React.useCallback(() => {
    if (onShippingStep) {
      setOnShippingStep(false);
      return;
    }
    if (isFirstStep) return;
    setActiveCategory(STEPS[stepIndex - 1].value);
  }, [isFirstStep, onShippingStep, stepIndex]);

  const handleSaveAndNext = React.useCallback(() => {
    if (submitting || isFinalStep) return;

    markChecked(activeCategory);

    const tabErrors = filterCrfErrorsByCategory(validation.errors, costItems, [
      activeCategory,
    ]);

    if (hasCrfErrors(tabErrors)) {
      showFixToast(tabErrors);
      return;
    }

    if (isLastStep) {
      // isFinalStep is false here only because requiresShipping is true —
      // move on to the Shipping step instead of the (nonexistent) next tab.
      setOnShippingStep(true);
      return;
    }

    setActiveCategory(STEPS[stepIndex + 1].value);
  }, [
    activeCategory,
    costItems,
    isFinalStep,
    isLastStep,
    markChecked,
    showFixToast,
    stepIndex,
    submitting,
    validation.errors,
  ]);

  /**
   * Live stock re-check for souvenir lines right before saving.
   * Writes the fresh availability onto the lines, so the schema shows
   * "Only N in stock" / "Out of stock" on exactly the lines that changed.
   * Returns true when every souvenir line can still be fulfilled.
   */
  const verifySouvenirStock = React.useCallback(async (): Promise<boolean> => {
    const souvenirLines = costItems.filter(
      (item) => item.category === SOUVENIR && item.sku,
    );
    if (souvenirLines.length === 0) return true;

    let result;
    try {
      result = await stockCheckMutation.mutateAsync(
        souvenirLines.map((item) => ({
          sku: item.sku as string,
          quantity: Number(item.quantity) || 0,
        })),
      );
    } catch (error) {
      console.error("CRF stock check failed:", error);
      showToast({
        type: "error",
        title: "Couldn't check stock",
        description:
          "The store couldn't be reached to confirm souvenir stock. Please try again.",
      });
      return false;
    }

    const bySku = new Map(
      result.lines.map((line) => [line.sku.toLowerCase(), line]),
    );

    setCostItems((previous) =>
      previous.map((item) => {
        if (item.category !== SOUVENIR || !item.sku) return item;
        const line = bySku.get(item.sku.toLowerCase());
        return line
          ? { ...item, availableQty: line.available, stockStatus: line.status }
          : item;
      }),
    );

    if (result.allAvailable) return true;

    setOnShippingStep(false);
    setActiveCategory("SOUVENIR");
    const shortCount = result.lines.filter(
      (line) => line.status !== "AVAILABLE",
    ).length;
    showToast({
      type: "error",
      title: "Stock changed",
      description: `${shortCount} souvenir ${shortCount === 1 ? "item has" : "items have"} less stock than requested. Adjust the highlighted items and save again.`,
    });
    return false;
  }, [costItems, showToast, stockCheckMutation]);

  const handleSubmit = React.useCallback(async () => {
    if (submitting) return;

    if (productsQuery.isError) {
      showToast({
        type: "error",
        title: "Error",
        description:
          "CRF products failed to load. Please refresh and try again.",
      });
      return;
    }

    setFinalAttempted(true);

    if (!validation.success) {
      // Bring the user to the tab that has the first broken line.
      const invalidCategory = getFirstInvalidCategory(
        validation.errors,
        costItems,
      );
      setOnShippingStep(false);
      if (invalidCategory) setActiveCategory(invalidCategory);

      showFixToast(validation.errors);
      return;
    }

    // Shipping details are only collected/required when there's actually a
    // souvenir or printed-material line to ship — see this hook's header
    // comment.
    let dispatchDetails: DispatchDetailsInput | undefined;
    if (requiresShipping) {
      const dispatchValidation = validateDispatchForm(dispatchValues);
      setDispatchErrors(dispatchValidation.errors);
      if (!dispatchValidation.success) {
        setOnShippingStep(true);
        showToast({
          type: "error",
          title: "Check the shipping details",
          description:
            Object.values(dispatchValidation.errors).find(Boolean) ||
            "Some fields need attention.",
        });
        return;
      }
      dispatchDetails = dispatchValidation.data;
    }

    // Store stock can change between adding an item and saving.
    if (!(await verifySouvenirStock())) return;

    try {
      // Schema output: trimmed, rounded line items. buildCrfPayload turns
      // each into exactly what the backend accepts — identity + quantity
      // (+ size for artworks) for a catalog line, never rate/amount/total
      // (the backend computes those from ProductMaster.unitRate); for a
      // souvenir line, identity + quantity + the `amount` audit snapshot
      // (price × quantity as already shown to the user) — still no
      // title/image/GST/stock, which stay display-only.
      const payload = {
        ...buildCrfPayload(
          validation.data.lineItems as unknown as CrfLineItem[],
          validation.data.epcId,
        ),
        ...(dispatchDetails ? { dispatchDetails } : {}),
      };

      const saved = crfId
        ? await updateCrfMutation.mutateAsync({ crfId, payload })
        : await createCrfMutation.mutateAsync(payload);

      showToast({
        type: "success",
        title: "Success",
        description: crfId
          ? "CRF modified successfully."
          : "CRF created successfully.",
      });

      // Parent decides what's next (refresh EPC, move the wizard to EPF …).
      await onSuccess(saved);
    } catch (error: any) {
      console.error("CRF save failed:", error);

      showToast({
        type: "error",
        title: "Error",
        description:
          error?.response?.data?.message ||
          error?.message ||
          "Failed to save CRF.",
      });
    }
  }, [
    costItems,
    createCrfMutation,
    crfId,
    dispatchValues,
    requiresShipping,
    onSuccess,
    productsQuery.isError,
    showFixToast,
    showToast,
    submitting,
    updateCrfMutation,
    validation,
    verifySouvenirStock,
  ]);

  const handleReset = React.useCallback(() => {
    // Tabs are independent: only the active tab goes back to its initial lines.
    setCostItems((previous) => [
      ...previous.filter((item) => item.category !== activeCategory),
      ...initialCostItemsRef.current.filter(
        (item) => item.category === activeCategory,
      ),
    ]);
    setCheckedCategories((previous) =>
      previous.filter((category) => category !== activeCategory),
    );
  }, [activeCategory]);

  return {
    costItems,
    setCostItems,
    options,
    errors,
    loading,
    submitting,
    isEditMode,
    isDirty,

    steps: STEPS,
    activeCategory,
    setActiveCategory,
    goToCategory,
    goToShipping,
    stepIndex,
    isFirstStep,
    isLastStep,

    requiresShipping,
    onShippingStep,
    isFinalStep,
    dispatchValues,
    dispatchErrors,
    setDispatchField,

    handleBack,
    handleSaveAndNext,
    handleSubmit,
    handleReset,
  };
}
