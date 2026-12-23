// modules/machine-telemetry/pages/UtilizationPage.tsx
//
// Same draft-vs-applied, card-stacked shape as FleetMapPage.tsx: nothing
// is fetched until Apply is clicked, filter bar and results each sit in
// their own card. Scoped to two fields only (Machine Serial Number, Date
// Range) — the Model/Classification/Customer version of this page was
// built and then deliberately stripped back down, since without a
// machine-picker dropdown those fields had nothing left to narrow.
//
// Apply is disabled until a serial number is entered (see `canApply`) —
// not arbitrary: getUtilizationTrends with no machineSerialNumbers filter
// returns every machine's telemetry for the date window, which this page
// has no UI built to show (UtilizationChart expects one machine, or a
// handful to compare — not the whole fleet).
import { useState } from "react";
import type { DateRange } from "react-day-picker";

import { useUtilizationTrends } from "../hooks/useMachineTelemetryQueries";
import { UtilizationChart } from "../components/UtilizationChart";
import {
  UtilizationFilterBar,
  EMPTY_UTILIZATION_FILTER_DRAFT,
  type UtilizationFilterDraft,
} from "../components/UtilizationFilterBar";

// DatePickerInput's range value carries Date objects; the API wants
// "YYYY-MM-DD" strings (see UtilizationFilters on the FE types side,
// mirroring the backend's parseUtilizationQuery). Matches the date
// formatting already used elsewhere in this module rather than inventing
// another one.
function toIsoDateString(date: Date | undefined): string | undefined {
  return date ? date.toISOString().slice(0, 10) : undefined;
}

type UtilizationAppliedFilters = {
  machineSerialNumber: string;
  dateRange: DateRange | undefined;
};

export default function UtilizationPage() {
  const [filterDraft, setFilterDraft] = useState<UtilizationFilterDraft>(
    EMPTY_UTILIZATION_FILTER_DRAFT,
  );
  // null = "Apply hasn't been clicked yet" — same convention as
  // FleetMapPage's appliedFilters, rather than overloading an empty
  // machineSerialNumber to mean the same thing.
  const [appliedFilters, setAppliedFilters] =
    useState<UtilizationAppliedFilters | null>(null);

  const canApply = filterDraft.machineSerialNumber.trim().length > 0;

  const handleDraftChange = (patch: Partial<UtilizationFilterDraft>) => {
    setFilterDraft((current) => ({ ...current, ...patch }));
  };

  const handleApply = () => {
    if (!canApply) return;

    setAppliedFilters({
      machineSerialNumber: filterDraft.machineSerialNumber.trim(),
      dateRange: filterDraft.dateRange,
    });
  };

  const handleClearAll = () => {
    setFilterDraft(EMPTY_UTILIZATION_FILTER_DRAFT);
    setAppliedFilters(null);
  };

  const hasAppliedFilters = appliedFilters !== null;

  const {
    data: utilization,
    isLoading,
    error,
  } = useUtilizationTrends(
    {
      machineSerialNumbers: appliedFilters
        ? [appliedFilters.machineSerialNumber]
        : undefined,
      dateFrom: toIsoDateString(appliedFilters?.dateRange?.from),
      dateTo: toIsoDateString(appliedFilters?.dateRange?.to),
    },
    { enabled: hasAppliedFilters },
  );

  const hasNoData =
    hasAppliedFilters && !isLoading && !error && (utilization?.length ?? 0) === 0;

  return (
    <div className="machine-telemetry-page">
      <h2>Utilization Trends</h2>

      <UtilizationFilterBar
        draft={filterDraft}
        onDraftChange={handleDraftChange}
        onApply={handleApply}
        onClearAll={handleClearAll}
        canApply={canApply}
      />

      <div className="machine-telemetry-results-card">
        {!hasAppliedFilters ? (
          <div className="machine-telemetry-empty-state">
            <p>Enter a machine serial number and click Apply to see its utilization trend.</p>
            <p className="machine-telemetry-empty-state-hint">
              Nothing is plotted until Apply is clicked.
            </p>
          </div>
        ) : (
          <>
            {isLoading ? <p>Loading utilization data…</p> : null}
            {error ? <p role="alert">Couldn't load utilization trends.</p> : null}
            {hasNoData ? (
              <div className="machine-telemetry-empty-state">
                <p>No utilization data for this machine in the selected range.</p>
              </div>
            ) : null}
            {!isLoading && !error && !hasNoData ? (
              <UtilizationChart machines={utilization ?? []} />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
