// components/ui/tables/LineItemTable/lineItem.utils.ts

// NOTE (DRY cleanup, 2026-12-02): this file used to also hold a second copy of
// the line-item math helpers (getLineItemQuantity/getLineItemAmount/
// getLineItemRate/getLineItemTotal/getLineItemsTotal) and the line-item column
// presets (DEFAULT_COLUMNS/OVERHEAD_COLUMNS/ARTWORK_COLUMNS/CATEGORY_COLUMNS),
// per a header comment saying they'd been "moved from"
// activity-planner/utils/lineItem.ts and the "Line-item column presets" block
// of activity-planner/utils/constant.ts. That move was never finished: no
// caller was ever repointed here.
//
// - The math helpers are still live in
//   modules/marketing/activity-planner/utils/lineItemHelper.ts (imported by
//   forms/EPF/epf.mapper.ts) — this file's copies were unused dead weight.
// - The column presets are still live in
//   modules/marketing/activity-planner/utils/constant.ts (imported by
//   LineTableView.tsx and shared/LineItemTable.tsx) — this file's copies were
//   also unused, and had drifted from the live ones (OVERHEAD_COLUMNS: "Rate"
//   vs. the live "Amount" label on the rate column, and quotation colSpan 1
//   vs. the live colSpan 3).
//
// Both dead copies were removed rather than adopted, to keep current behavior
// unchanged. If this module is ever made the single shared source for real,
// do it by repointing lineItemHelper.ts's and utils/constant.ts's importers
// here and deleting those two files — not by reviving this comment again.
//
// `toNumber` is kept: it's the one export from here that a real caller
// (modules/marketing/crf/core/mapper.ts) already uses.

/** Finite number from a number or numeric string; otherwise `fallback`. */
export const toNumber = (value: unknown, fallback = 0): number => {
  const num =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : Number.NaN;

  return Number.isFinite(num) ? num : fallback;
};
