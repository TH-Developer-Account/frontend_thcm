// modules/machine-telemetry/pages/DataHealthPage.tsx
//
// Two independent sections: the KPI tiles (DataHealthSummary) and the
// machine directory listing (MachineDirectory) each own their own query —
// a slow or failed directory fetch shouldn't block the tiles from
// rendering, and vice versa, so this page composes them rather than
// gating everything behind one combined loading/error state.
import { useDataHealth } from "../hooks/useMachineTelemetryQueries";
import { DataHealthSummary } from "../components/DataHealthSummary";
import { MachineDirectory } from "../components/MachineDirectory";

export default function DataHealthPage() {
  const { data, isLoading, error } = useDataHealth();

  return (
    <div className="machine-telemetry-page">
      <h2>Machine Info</h2>

      {isLoading ? <p>Loading Machine Info…</p> : null}
      {error ? <p role="alert">Couldn't load Machine Information.</p> : null}
      {data ? <DataHealthSummary data={data} /> : null}

      <MachineDirectory />
    </div>
  );
}
