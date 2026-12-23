// modules/machine-telemetry/pages/FleetMapPage.tsx
//
// Draft-vs-applied filter state: the filter bar edits a local "draft"
// (`filterDraft`) freely — nothing is fetched while the user is still
// picking options. Only clicking Apply copies the draft into
// `appliedFilters`, which is both what's sent to useFleetLocations AND
// what flips its `enabled` flag on. This replaces the earlier
// single-model-dropdown version (model picked -> fetch immediately) with
// four fields deciding that together, per the explicit "there has to be
// an apply button, don't plot until applied" request.
//
// `appliedFilters === null` means "Apply hasn't been clicked yet" — the
// first empty state. Once applied, a *separate* empty state covers
// "Apply was clicked, zero machines matched." These are deliberately two
// different messages/UI, not one: the first means "you haven't searched",
// the second means "you searched, this is empty."
//
// Apply is disabled until at least one field has a value (see `canApply`
// below) — not just a UX nicety. Applying with every field empty would
// fetch every machine with telemetry (30k+), which is the exact scenario
// that blocked the main thread for 16.7s before the model filter existed
// (see FleetMap.tsx's header comment / this module's marker-clustering
// TODO). Marker clustering would remove the need for this guard; until
// that's done, this is the safeguard that replaces it.
import { useMemo, useState } from "react";

import {
  useFleetLocations,
  useFleetModelOptions,
  useFleetCustomerOptions,
} from "../hooks/useMachineTelemetryQueries";
import { FleetMap } from "../components/FleetMap";
import Button from "../../../components/common/Button";
import {
  FleetMapFilterBar,
  EMPTY_FLEET_MAP_FILTER_DRAFT,
  type FleetMapFilterDraft,
} from "../components/FleetMapFilterBar";
import type {
  FleetClassification,
  FleetLocationFilters,
} from "../types/machineTelemetry.types";
import type { Option } from "../../../components/forms/input.types";

export default function FleetMapPage() {
  const [filterDraft, setFilterDraft] = useState<FleetMapFilterDraft>(
    EMPTY_FLEET_MAP_FILTER_DRAFT,
  );
  const [appliedFilters, setAppliedFilters] =
    useState<FleetLocationFilters | null>(null);

  const { data: modelOptions, isLoading: isLoadingModels } =
    useFleetModelOptions();
  const { data: customerOptions, isLoading: isLoadingCustomers } =
    useFleetCustomerOptions();

  const modelSelectOptions: Option[] = useMemo(
    () =>
      (modelOptions ?? []).map((model) => ({
        value: model.modelId,
        label: model.modelName,
      })),
    [modelOptions],
  );

  const customerSelectOptions: Option[] = useMemo(
    () =>
      (customerOptions ?? []).map((customer) => ({
        value: customer.custCode,
        label: customer.custCode,
      })),
    [customerOptions],
  );

  const canApply =
    filterDraft.models.length > 0 ||
    filterDraft.classifications.length > 0 ||
    filterDraft.customers.length > 0 ||
    filterDraft.machineSerialNumber.trim().length > 0;

  const handleDraftChange = (patch: Partial<FleetMapFilterDraft>) => {
    setFilterDraft((current) => ({ ...current, ...patch }));
  };

  const handleApply = () => {
    if (!canApply) return;

    setAppliedFilters({
      modelIds: filterDraft.models.map((option) => option.value),
      classifications: filterDraft.classifications.map(
        (option) => option.value as FleetClassification,
      ),
      custCodes: filterDraft.customers.map((option) => option.value),
      machineSerialNumber: filterDraft.machineSerialNumber.trim() || undefined,
    });
  };

  const handleClearAll = () => {
    setFilterDraft(EMPTY_FLEET_MAP_FILTER_DRAFT);
    setAppliedFilters(null);
  };

  const hasAppliedFilters = appliedFilters !== null;

  const {
    data: machines,
    isLoading,
    error,
  } = useFleetLocations(appliedFilters ?? {}, { enabled: hasAppliedFilters });

  const hasNoMatches =
    hasAppliedFilters && !isLoading && !error && (machines?.length ?? 0) === 0;

  return (
    <div className="machine-telemetry-page">
      <h2>Fleet Map</h2>

      <FleetMapFilterBar
        draft={filterDraft}
        onDraftChange={handleDraftChange}
        onApply={handleApply}
        onClearAll={handleClearAll}
        canApply={canApply}
        modelOptions={modelSelectOptions}
        customerOptions={customerSelectOptions}
        isLoadingOptions={isLoadingModels || isLoadingCustomers}
      />

      <div className="machine-telemetry-results-card">
        {!hasAppliedFilters ? (
          <div className="machine-telemetry-empty-state">
            <p>Choose filters above and click Apply to plot machines on the map.</p>
            <p className="machine-telemetry-empty-state-hint">
              Nothing is plotted until Apply is clicked.
            </p>
          </div>
        ) : (
          <>
            {isLoading ? <p>Loading fleet map…</p> : null}
            {error ? <p role="alert">Couldn't load fleet locations.</p> : null}
            {hasNoMatches ? (
              <div className="machine-telemetry-empty-state">
                <p>No machines match these filters.</p>
                <Button
                  type="button"
                  text="Clear filters"
                  appearance="standard"
                  variant="outline"
                  size="sm"
                  onClick={handleClearAll}
                />
              </div>
            ) : null}
            {!isLoading && !error && !hasNoMatches ? (
              <>
                <p>{machines?.length ?? 0} machine(s) reporting.</p>
                <FleetMap machines={machines ?? []} />
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
