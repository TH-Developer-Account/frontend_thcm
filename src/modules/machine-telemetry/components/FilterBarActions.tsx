// modules/machine-telemetry/components/FilterBarActions.tsx
//
// The Clear-all/Apply pair was identical, duplicated verbatim between
// FleetMapFilterBar and UtilizationFilterBar once the latter was added —
// extracted once there were two copies (same reasoning as the
// FLEET_CLASSIFICATIONS/parseClassificationsParam extractions on the
// backend side: generalize on the second consumer, not preemptively).
import Button from "../../../components/common/Button";

type FilterBarActionsProps = {
  onApply: () => void;
  onClearAll: () => void;
  canApply: boolean;
};

export function FilterBarActions({
  onApply,
  onClearAll,
  canApply,
}: FilterBarActionsProps) {
  return (
    <div className="bottom-buttons-bar-end machine-telemetry-filter-bar-actions">
      <Button
        type="button"
        text="Clear all"
        appearance="standard"
        variant="outline"
        size="sm"
        onClick={onClearAll}
      />
      <Button
        type="button"
        text="Apply"
        appearance="standard"
        variant="brand"
        size="sm"
        disabled={!canApply}
        onClick={onApply}
      />
    </div>
  );
}

export default FilterBarActions;
