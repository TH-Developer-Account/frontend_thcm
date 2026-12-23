// modules/machine-telemetry/components/FleetMap.tsx
//
// Plots each machine's latest known location as a CircleMarker — not the
// default L.marker icon, which needs its PNG assets configured through
// whatever bundler this app uses (a classic Leaflet/bundler gotcha).
// CircleMarker is pure SVG, so there's nothing to configure.
//
// Marker color is a STATUS encoding (how recently this machine reported),
// not a categorical one — reuses the existing semantic status tokens
// (success/warning/danger) rather than inventing new chart colors, and
// never relies on color alone: every marker's popup states the same thing
// in words, not just by color.
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";

// Narrowed to just the fields this component actually reads, rather than
// the full FleetLocationRow (which also carries custCode/isKeyAccount/
// pincode/etc. that nothing here uses) — depending on the smaller shape
// means this map can plot a single machine from MachineDetail's location
// payload too (MachineDetailPage), which has no hmr/dailyOperationHrs to
// offer (that's the utilization chart's job on that page, not a second
// copy of it here). FleetLocationRow still satisfies this type structurally,
// so FleetMapPage passing it needs no change.
export type FleetMapMarker = {
  machineSerialNumber: string;
  modelName: string | null;
  plant: string | null;
  latitude: number;
  longitude: number;
  lastReportedAt: string | null;
  hmr?: number;
  dailyOperationHrs?: number | null;
};

type FleetMapProps = {
  machines: FleetMapMarker[];
};

type ReportingStatus = "recent" | "lagging" | "stale";

const RECENT_THRESHOLD_DAYS = 2;
const LAGGING_THRESHOLD_DAYS = 7; // matches the backend's stale-machine default

const STATUS_COLOR: Record<ReportingStatus, string> = {
  recent: "var(--color-success)",
  lagging: "var(--color-warning)",
  stale: "var(--color-error)",
};

const STATUS_LABEL: Record<ReportingStatus, string> = {
  recent: "Reporting normally",
  lagging: "Reporting is lagging",
  stale: "Not reporting",
};

function getReportingStatus(
  lastReportedAt: string | null,
  now: Date,
): ReportingStatus {
  if (!lastReportedAt) return "stale";

  const daysSinceReport =
    (now.getTime() - new Date(lastReportedAt).getTime()) /
    (1000 * 60 * 60 * 24);

  if (daysSinceReport <= RECENT_THRESHOLD_DAYS) return "recent";
  if (daysSinceReport <= LAGGING_THRESHOLD_DAYS) return "lagging";
  return "stale";
}

// India's rough geographic center — only used when there's nothing to
// plot yet, so the map isn't centered on (0, 0) in the Atlantic.
const DEFAULT_CENTER: [number, number] = [22.5, 78.9];
const DEFAULT_ZOOM = 5;

export function FleetMap({ machines }: FleetMapProps) {
  const now = new Date();
  const center: [number, number] =
    machines.length > 0
      ? [machines[0].latitude, machines[0].longitude]
      : DEFAULT_CENTER;

  return (
    <MapContainer
      center={center}
      zoom={DEFAULT_ZOOM}
      scrollWheelZoom
      className="machine-telemetry-map"
      aria-label="Fleet location map"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {machines.map((machine) => {
        const status = getReportingStatus(machine.lastReportedAt, now);
        return (
          <CircleMarker
            key={machine.machineSerialNumber}
            center={[machine.latitude, machine.longitude]}
            radius={8}
            pathOptions={{
              color: STATUS_COLOR[status],
              fillColor: STATUS_COLOR[status],
              fillOpacity: 0.8,
            }}
          >
            <Popup>
              <strong>{machine.machineSerialNumber}</strong>
              {machine.modelName ? ` — ${machine.modelName}` : ""}
              <br />
              {STATUS_LABEL[status]}
              <br />
              {machine.plant ? `Plant: ${machine.plant}` : null}
              {machine.hmr !== undefined ? (
                <>
                  <br />
                  HMR: {machine.hmr.toLocaleString()}
                  {machine.dailyOperationHrs !== null &&
                  machine.dailyOperationHrs !== undefined
                    ? ` · ${machine.dailyOperationHrs.toFixed(1)} hrs/day`
                    : null}
                </>
              ) : null}
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}

export default FleetMap;
