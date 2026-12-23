// modules/machine-telemetry/components/DataHealthSummary.tsx
//
// KPI tiles via the existing MetricCard/MetricGrid (components/ui/MetricCard)
// rather than building new ones — this is exactly the "one important
// number with a label" job MetricCard already does. Tone on each tile
// matches the existing MetricTone vocabulary (danger/warning/info/success),
// kept distinct from the chart's categorical colors elsewhere in this
// module — status colors are reserved, never doubled as series colors.
//
// The Stale-machines/Never-reported tables that used to live below these
// tiles are gone — MachineDirectory (rendered by DataHealthPage below this
// component) folds both into one filterable/paginated listing with a
// Status column instead, so this component is tiles-only now.
import { MetricCard, MetricGrid } from "../../../components/ui/MetricCard";
import type { DataHealthResult } from "../types/machineTelemetry.types";

type DataHealthSummaryProps = {
  data: DataHealthResult;
};

export function DataHealthSummary({ data }: DataHealthSummaryProps) {
  const { staleMachines, neverReported, classificationCoverage } = data;

  return (
    <div className="machine-telemetry-data-health">
      <MetricGrid columns={4} variant="soft">
        <MetricCard
          label="Stale machines"
          value={staleMachines.length}
          tone={staleMachines.length > 0 ? "danger" : "success"}
          description="Haven't reported within the threshold window"
        />
        <MetricCard
          label="Never reported"
          value={neverReported.length}
          tone={neverReported.length > 0 ? "warning" : "success"}
          description="Key-account machines with zero telemetry rows"
        />
        <MetricCard
          label="ConSite"
          value={classificationCoverage.consite}
          tone="info"
        />
        <MetricCard
          label="InSite"
          value={classificationCoverage.insite}
          tone="info"
        />
      </MetricGrid>

      {classificationCoverage.unclassified > 0 ? (
        <MetricCard
          label="Unclassified machines"
          value={classificationCoverage.unclassified}
          tone="warning"
          description="Key-account machines with no ConSite/InSite classification yet"
        />
      ) : null}
    </div>
  );
}

export default DataHealthSummary;
