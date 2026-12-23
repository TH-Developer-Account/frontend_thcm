// modules/machine-telemetry/components/FleetMapFilterBar.tsx
//
// Pure presentational filter bar: FleetMapPage owns the draft/applied
// state split (see its header comment for why), this component only
// renders the four controls against whatever draft it's given and calls
// back on every keystroke/selection. Kept separate from FleetMapPage so
// the page stays about data orchestration (queries, applied-vs-draft
// state) and this stays about the four fields — same split as
// BusinessPartners.tsx (page) vs BPTable.tsx (presentation).
import MultiSelectInput from "../../../components/forms/MultiSelectInput";
import FormInput from "../../../components/forms/FormInput";
import { FilterBarActions } from "./FilterBarActions";
import type { Option } from "../../../components/forms/input.types";

export type FleetMapFilterDraft = {
  models: Option[];
  classifications: Option[];
  customers: Option[];
  machineSerialNumber: string;
};

export const EMPTY_FLEET_MAP_FILTER_DRAFT: FleetMapFilterDraft = {
  models: [],
  classifications: [],
  customers: [],
  machineSerialNumber: "",
};

// Fixed list, not fetched — isConsiteMachine only ever has these three
// states (see Machine.isConsiteMachine on the backend), so there's no
// options endpoint for this one the way there is for models/customers.
const CLASSIFICATION_OPTIONS: Option[] = [
  { value: "consite", label: "ConSite" },
  { value: "insite", label: "InSite" },
  { value: "unclassified", label: "Unclassified" },
];

type FleetMapFilterBarProps = {
  draft: FleetMapFilterDraft;
  onDraftChange: (patch: Partial<FleetMapFilterDraft>) => void;
  onApply: () => void;
  onClearAll: () => void;
  canApply: boolean;
  modelOptions: Option[];
  customerOptions: Option[];
  isLoadingOptions: boolean;
};

export function FleetMapFilterBar({
  draft,
  onDraftChange,
  onApply,
  onClearAll,
  canApply,
  modelOptions,
  customerOptions,
  isLoadingOptions,
}: FleetMapFilterBarProps) {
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
          label="Classification"
          name="classifications"
          value={draft.classifications}
          options={CLASSIFICATION_OPTIONS}
          placeholder="ConSite / InSite"
          onValueChange={({ value }) => onDraftChange({ classifications: value })}
        />

        <FormInput
          label="Machine serial number"
          name="machineSerialNumber"
          value={draft.machineSerialNumber}
          placeholder="e.g. 0ACH-000864"
          onChange={(event) =>
            onDraftChange({ machineSerialNumber: event.target.value })
          }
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
      </div>

      <FilterBarActions
        onApply={onApply}
        onClearAll={onClearAll}
        canApply={canApply}
      />
    </div>
  );
}

export default FleetMapFilterBar;
