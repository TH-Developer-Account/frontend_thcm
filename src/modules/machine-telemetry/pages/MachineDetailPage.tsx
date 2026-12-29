// modules/machine-telemetry/pages/MachineDetailPage.tsx
//
// Drill-down reached by clicking a row in MachineDirectory (DataHealthPage).
// Billing/Location use ReadOnlyGrid/ReadOnlyField — the app's existing
// "submitted data" display component (dt/dd pairs, built-in "Not provided"
// empty state, currency/date tabular-figure styling) — rather than
// hand-rolled label/value markup, since that's exactly the job this is.
import { useState } from "react";
import { useParams } from "react-router-dom";
import type { DateRange } from "react-day-picker";

import Card from "../../../components/common/Card";
import { Badge } from "../../../components/common/Badge";
import DatePickerInput from "../../../components/common/DatePickerInput";
import ReadOnlyField, {
  ReadOnlyGrid,
} from "../../../components/forms/ReadOnlyField";
import { FleetMap, type FleetMapMarker } from "../components/FleetMap";
import { UtilizationChart } from "../components/UtilizationChart";
import {
  useMachineDetail,
  useUtilizationTrends,
} from "../hooks/useMachineTelemetryQueries";

function toIsoDateString(date: Date | undefined): string | undefined {
  return date ? date.toISOString().slice(0, 10) : undefined;
}

// ReadOnlyField's valueType="date"/"currency" only control figure styling
// (tabular, no wrap) — they don't format the raw value themselves, so the
// ISO timestamp strings this API returns still need converting here, same
// as everywhere else in this module that shows a date.
function formatDateValue(value: string | null): string | null {
  return value ? new Date(value).toLocaleDateString() : null;
}

// function formatCurrencyValue(value: number | null): string | null {
//   return value === null ? null : `₹ ${value.toLocaleString("en-IN")}`;
// }

export default function MachineDetailPage() {
  const { machineSerialNumber = "" } = useParams<{
    machineSerialNumber: string;
  }>();
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);

  const {
    data: machine,
    isLoading,
    error,
  } = useMachineDetail(machineSerialNumber);

  // Always on, unlike the Utilization page's own MSN-gated Apply: this
  // page already knows which single machine to chart, so there's no
  // "fetch everything" risk to guard against — the date range just
  // refines an already-scoped query live as it's picked.
  const { data: utilization, isLoading: isLoadingUtilization } =
    useUtilizationTrends(
      {
        machineSerialNumbers: [machineSerialNumber],
        dateFrom: toIsoDateString(dateRange?.from),
        dateTo: toIsoDateString(dateRange?.to),
      },
      { enabled: Boolean(machineSerialNumber) },
    );

  if (isLoading) return <p>Loading machine…</p>;
  if (error) return <p role="alert">Couldn't load this machine.</p>;
  if (!machine) return <p>Machine not found.</p>;

  const classificationLabel =
    machine.isConsiteMachine === true
      ? "ConSite"
      : machine.isConsiteMachine === false
        ? "InSite"
        : "Unclassified";

  const mapMarker: FleetMapMarker | null =
    machine.location.latitude !== null && machine.location.longitude !== null
      ? {
          machineSerialNumber: machine.machineSerialNumber,
          modelName: machine.modelName,
          plant: machine.plant,
          latitude: machine.location.latitude,
          longitude: machine.location.longitude,
          lastReportedAt: machine.lastReportedAt,
        }
      : null;

  return (
    <div className="machine-telemetry-page">
      <div className="section-heading-row">
        <div className="page-heading-group">
          <h2>{machine.machineSerialNumber}</h2>
          <p>
            {machine.modelName ?? "Unknown model"} ·{" "}
            {machine.custCode ?? "No customer code"} · {classificationLabel}
          </p>
        </div>
        <Badge status={machine.status} />
      </div>

      <div className="machine-telemetry-results-card">
        <h3>Utilization</h3>
        <DatePickerInput
          label="Date range"
          mode="range"
          value={dateRange}
          onChange={(value) => setDateRange(value as DateRange | undefined)}
        />
        {isLoadingUtilization ? (
          <p>Loading utilization…</p>
        ) : (
          <UtilizationChart machines={utilization ?? []} />
        )}
      </div>

      {/* GR, Invoice and ByD are now three separate documents (the backend
          no longer merges GR's production order with ByD's invoice into
          one "purchase order" pair), so each gets its own card rather than
          being flattened back into one ambiguous "Billing" section. */}
      <Card title="Goods Receipt (GR)">
        <ReadOnlyGrid columns={3}>
          <ReadOnlyField
            label="Production order no."
            value={machine.billing.gr.productionOrderNo}
          />
          <ReadOnlyField
            label="Order date"
            value={formatDateValue(machine.billing.gr.orderDate)}
            valueType="date"
          />
          <ReadOnlyField
            label="Goods receipt date"
            value={formatDateValue(machine.billing.gr.goodsReceiptDate)}
            valueType="date"
          />
          {/* <ReadOnlyField
            label="Goods receipt value"
            value={formatCurrencyValue(machine.billing.gr.goodsReceiptValue)}
            valueType="currency"
          /> */}
        </ReadOnlyGrid>
      </Card>

      <Card title="Invoice">
        <ReadOnlyGrid columns={3}>
          <ReadOnlyField
            label="Invoice no."
            value={machine.billing.in.invoiceNo}
          />
          <ReadOnlyField
            label="Invoice date"
            value={formatDateValue(machine.billing.in.invoiceDate)}
            valueType="date"
          />
          {/* <ReadOnlyField
            label="Invoice value"
            value={formatCurrencyValue(machine.billing.in.invoiceValue)}
            valueType="currency"
          /> */}
        </ReadOnlyGrid>
      </Card>

      <Card title="ByD Billing">
        <ReadOnlyGrid columns={3}>
          <ReadOnlyField
            label="Invoice no."
            value={machine.billing.byd.invoiceNo}
          />
          <ReadOnlyField
            label="Invoice date"
            value={formatDateValue(machine.billing.byd.invoiceDate)}
            valueType="date"
          />
          {/* <ReadOnlyField
            label="Invoice value"
            value={formatCurrencyValue(machine.billing.byd.invoiceValue)}
            valueType="currency"
          /> */}
        </ReadOnlyGrid>
      </Card>

      <Card title="Location">
        <ReadOnlyGrid columns={2}>
          <ReadOnlyField
            label="Site location"
            value={machine.location.siteLocation}
          />
          <ReadOnlyField label="Pincode" value={machine.location.pincode} />
        </ReadOnlyGrid>
        {mapMarker ? (
          <FleetMap machines={[mapMarker]} />
        ) : (
          <p>No location data available for this machine.</p>
        )}
      </Card>
    </div>
  );
}
