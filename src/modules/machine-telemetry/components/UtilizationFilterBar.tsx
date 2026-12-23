// modules/machine-telemetry/components/UtilizationFilterBar.tsx
//
// Same card/Apply/Clear-all shape as FleetMapFilterBar.tsx, scoped down to
// the two fields this page actually needs: Machine Serial Number (exact
// text match, same semantics as Fleet Map's MSN field) and a date range
// via the app's existing DatePickerInput (components/common), not raw
// <input type="date"> — reusing the real component instead of
// reimplementing a range picker.
import DatePickerInput from "../../../components/common/DatePickerInput";
import type { DateRange } from "react-day-picker";
import FormInput from "../../../components/forms/FormInput";
import { FilterBarActions } from "./FilterBarActions";

export type UtilizationFilterDraft = {
  machineSerialNumber: string;
  dateRange: DateRange | undefined;
};

export const EMPTY_UTILIZATION_FILTER_DRAFT: UtilizationFilterDraft = {
  machineSerialNumber: "",
  dateRange: undefined,
};

type UtilizationFilterBarProps = {
  draft: UtilizationFilterDraft;
  onDraftChange: (patch: Partial<UtilizationFilterDraft>) => void;
  onApply: () => void;
  onClearAll: () => void;
  canApply: boolean;
};

export function UtilizationFilterBar({
  draft,
  onDraftChange,
  onApply,
  onClearAll,
  canApply,
}: UtilizationFilterBarProps) {
  return (
    <div className="machine-telemetry-filter-bar">
      <div className="machine-telemetry-filter-bar-fields">
        <FormInput
          label="Machine serial number"
          name="machineSerialNumber"
          value={draft.machineSerialNumber}
          placeholder="e.g. 0ACH-000864"
          onChange={(event) =>
            onDraftChange({ machineSerialNumber: event.target.value })
          }
        />

        <DatePickerInput
          label="Date range"
          mode="range"
          value={draft.dateRange}
          onChange={(value) =>
            onDraftChange({ dateRange: value as DateRange | undefined })
          }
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

export default UtilizationFilterBar;
