// modules/machine-telemetry/components/MachineDirectoryFilterBar.tsx
//
// Same draft-vs-applied, card-shaped filter bar as FleetMapFilterBar/
// UtilizationFilterBar (Apply/Clear-all via the shared FilterBarActions) —
// per the explicit decision to keep this module's filter behavior
// consistent rather than instant-filtering just because this query is
// cheap. Four multiselects: Model, Customer and Classification reuse the
// exact options already fetched for Fleet Map (no new options endpoint
// needed); Status is a fixed three-value list, same reasoning as
// Classification's CLASSIFICATION_OPTIONS in FleetMapFilterBar — it's not
// fetched because MachineStatus only ever has these three values.
import MultiSelectInput from "../../../components/forms/MultiSelectInput";
import { FilterBarActions } from "./FilterBarActions";
import type { Option } from "../../../components/forms/input.types";

export type MachineDirectoryFilterDraft = {
  models: Option[];
  customers: Option[];
  classifications: Option[];
  statuses: Option[];
};

export const EMPTY_MACHINE_DIRECTORY_FILTER_DRAFT: MachineDirectoryFilterDraft =
  {
    models: [],
    customers: [],
    classifications: [],
    statuses: [],
  };

const CLASSIFICATION_OPTIONS: Option[] = [
  { value: "consite", label: "ConSite" },
  { value: "insite", label: "InSite" },
  { value: "unclassified", label: "Unclassified" },
];

const STATUS_OPTIONS: Option[] = [
  { value: "healthy", label: "Healthy" },
  { value: "stale", label: "Stale" },
  { value: "never_reported", label: "Never Reported" },
];

type MachineDirectoryFilterBarProps = {
  draft: MachineDirectoryFilterDraft;
  onDraftChange: (patch: Partial<MachineDirectoryFilterDraft>) => void;
  onApply: () => void;
  onClearAll: () => void;
  canApply: boolean;
  modelOptions: Option[];
  customerOptions: Option[];
  isLoadingOptions: boolean;
};

export function MachineDirectoryFilterBar({
  draft,
  onDraftChange,
  onApply,
  onClearAll,
  canApply,
  modelOptions,
  customerOptions,
  isLoadingOptions,
}: MachineDirectoryFilterBarProps) {
  return (
    <div className="machine-telemetry-filter-bar">
      <div className="machine-telemetry-filter-bar-fields">
        <MultiSelectInput
          label="Model"
          name="models"
          value={draft.models}
          options={modelOptions}
          isDisabled={isLoadingOptions}
          placeholder="All models"
          onValueChange={({ value }) => onDraftChange({ models: value })}
        />

        <MultiSelectInput
          label="Customer"
          name="customers"
          value={draft.customers}
          options={customerOptions}
          isDisabled={isLoadingOptions}
          placeholder="All customers"
          onValueChange={({ value }) => onDraftChange({ customers: value })}
        />

        <MultiSelectInput
          label="Classification"
          name="classifications"
          value={draft.classifications}
          options={CLASSIFICATION_OPTIONS}
          placeholder="ConSite / InSite"
          onValueChange={({ value }) =>
            onDraftChange({ classifications: value })
          }
        />

        <MultiSelectInput
          label="Status"
          name="statuses"
          value={draft.statuses}
          options={STATUS_OPTIONS}
          placeholder="All statuses"
          onValueChange={({ value }) => onDraftChange({ statuses: value })}
        />
      </div>

      <FilterBarActions
        onApply={onApply}
        onClearAll={onClearAll}
        canApply={canApply}
      />
    </div>
  );
}

export default MachineDirectoryFilterBar;
