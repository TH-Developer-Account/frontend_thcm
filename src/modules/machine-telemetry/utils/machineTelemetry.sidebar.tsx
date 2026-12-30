// modules/machine-telemetry/machineTelemetry.sidebar.ts
//
// Same shape as admin/admin.sidebar.tsx — a flat list of SidebarItems,
// rendered by the existing SidebarLayout. Wire this into
// layout/MainContentWrapper.tsx the same way handoutsSidebar/cppSidebar
// are (see that file's edit instructions).
import type { SidebarItem } from "../../../layout/layout.types";
import { Activity, Settings, MapPin, Building2 } from "lucide-react";

export const machineTelemetrySidebar: SidebarItem[] = [
  {
    id: "fleet-map",
    label: "Fleet Map",
    icon: <MapPin size={18} />,
    link: "/machine-telemetry/fleet-map",
  },
  {
    id: "utilization",
    label: "Utilization",
    icon: <Activity size={18} />,
    link: "/machine-telemetry/utilization",
  },
  {
    id: "data-health",
    label: "Machine Information",
    icon: <Settings size={18} />,
    link: "/machine-telemetry/data-health",
  },
  {
    id: "business-partner-analytics",
    label: "Business Partner Info",
    icon: <Building2 size={18} />,
    link: "/machine-telemetry/business-partner",
  },
];
