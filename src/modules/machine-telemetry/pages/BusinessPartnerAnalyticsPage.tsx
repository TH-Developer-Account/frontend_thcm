// modules/machine-telemetry/pages/BusinessPartnerAnalyticsPage.tsx
//
// New 4th page in the Machine Telemetry sidebar: search/pick a Business
// Partner, see an analytical rollup of its fleet (KPIs, model breakdown,
// usage trend) and Mobility activities (status breakdown), then the
// existing BPMachines/BPActivities tables for the row-level detail —
// those are reused as-is, not rebuilt, since they already do exactly this
// job given a businessPartnerId.
//
// Two independent concerns, same spirit as DataHealthPage: the aggregate
// analytics query and the BPMachines/BPActivities tables each own their
// own data fetching, so a slow/failed analytics call never blocks the
// tables (which already render fine with nothing but businessPartnerId).
//
// ASSUMPTIONS — unverified, please check before wiring this into the
// router:
//   1. Import paths below assume machine-telemetry, business-partners and
//      admin are sibling module folders (this module's own file headers
//      elsewhere say "modules/machine-telemetry/..."), and that
//      components/ui/MetricCard sits three levels up from
//      modules/machine-telemetry/pages/. Adjust if your layout differs.
//   2. BPMachines/BPActivities are assumed to be named exports (matching
//      DataHealthSummary/MachineDirectory's named-export convention this
//      module already uses) — switch to default imports if they aren't.
import { useState } from "react";

import BusinessPartnerAsyncSelect, {
  type BusinessPartnerOption,
} from "../../admin/users/BusinessPartnerAsyncSelect";
import BPMachines from "../../admin/business-partners/components/BPMachines";
import BPActivities from "../../admin/business-partners/components/BPActivities";
import { MetricCard, MetricGrid } from "../../../components/ui/MetricCard";
import { useBusinessPartnerAnalytics } from "../hooks/useMachineTelemetryQueries";
import { BPUsageTrendChart } from "../components/BPUsageTrendChart";
import { BreakdownDonutChart } from "../components/BreakdownDonutChart";

export default function BusinessPartnerAnalyticsPage() {
  const [selectedPartner, setSelectedPartner] =
    useState<BusinessPartnerOption | null>(null);

  const businessPartnerId = selectedPartner?.value ?? "";

  const { data, isLoading, error } = useBusinessPartnerAnalytics(
    businessPartnerId,
    {},
    { enabled: Boolean(businessPartnerId) },
  );

  return (
    <div className="machine-telemetry-page">
      <h2>Business Partner Info</h2>

      <BusinessPartnerAsyncSelect
        label="Business partner"
        placeholder="Search business partners..."
        value={selectedPartner}
        onChange={setSelectedPartner}
      />

      {!businessPartnerId ? (
        <p>Search for a business partner above to see its analytics.</p>
      ) : (
        <>
          {isLoading ? <p>Loading…</p> : null}
          {error ? (
            <p role="alert">Couldn't load this business partner's analytics.</p>
          ) : null}

          {data ? (
            <>
              <MetricGrid columns={4}>
                <MetricCard
                  label="Total machines"
                  value={data.kpis.totalMachines}
                />
                <MetricCard
                  label="Healthy"
                  value={data.kpis.healthy}
                  tone="success"
                />
                <MetricCard
                  label="Stale"
                  value={data.kpis.stale}
                  tone="warning"
                />
                <MetricCard
                  label="Never reported"
                  value={data.kpis.neverReported}
                  tone="blocked"
                />
              </MetricGrid>

              <section>
                <h3>Models in fleet</h3>
                <BreakdownDonutChart
                  data={data.modelBreakdown.map((item) => ({
                    label: item.modelName ?? "Unknown model",
                    count: item.machineCount,
                  }))}
                  emptyMessage="No machines on file for this business partner."
                />
              </section>

              <section>
                <h3>Usage trend</h3>
                <BPUsageTrendChart points={data.usageTrend} />
              </section>

              <section>
                <h3>Activities by status</h3>
                {data.activities.resolvable ? (
                  <BreakdownDonutChart
                    data={data.activities.statusBreakdown.map((item) => ({
                      label: item.activityStatusName,
                      count: item.count,
                    }))}
                    emptyMessage="No activities in this period."
                  />
                ) : (
                  <p>
                    Activities can't be resolved for this business partner (no
                    S/4 ID on file).
                  </p>
                )}
              </section>
            </>
          ) : null}

          <section>
            <h3>Machines</h3>
            <BPMachines businessPartnerId={businessPartnerId} />
          </section>

          <section>
            <h3>Activities</h3>
            <BPActivities businessPartnerId={businessPartnerId} />
          </section>
        </>
      )}
    </div>
  );
}
