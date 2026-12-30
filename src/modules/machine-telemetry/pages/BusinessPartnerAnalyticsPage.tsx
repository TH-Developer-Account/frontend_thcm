// modules/machine-telemetry/pages/BusinessPartnerAnalyticsPage.tsx
//
// New 4th page in the Machine Telemetry sidebar: search/pick a Business
// Partner, see an analytical rollup of its fleet (KPIs, model breakdown)
// and Mobility activities (status breakdown), its branches, main contact,
// default address and people count, then the existing BPMachines/
// BPActivities tables for the row-level detail — those are reused as-is,
// not rebuilt, since they already do exactly this job given a
// businessPartnerId.
//
// No usage-trend chart here — the Utilization page already covers that
// (and lets you compare several machines), so repeating it here would
// just be two charts answering the same question.
//
// Three independent concerns, same spirit as DataHealthPage: the fleet
// analytics query, the BP profile query (branches/contacts/addresses/
// people), and the BPMachines/BPActivities tables each own their own data
// fetching, so a slow/failed call on one never blocks the others.
//
// Branches/contact/address/people all come from useBusinessPartnerView —
// the same hook BusinessPartnerView.tsx (the BP admin edit page) uses —
// rather than a new endpoint, since that view model already resolves
// exactly what's needed:
//   - branches: BPBranchViewModel[]        -> count + list
//   - primaryContact: BPContactViewModel|null -> main contact
//   - primaryAddress: BPAddressViewModel|null -> default address
//   - people: BPPersonViewModel[]          -> count
//
// Main contact / default address render as plain read-only blocks here,
// not the full BPContactCard/BPAddressCard — those drag in add/remove/
// set-default mutations that have no business on a read-only rollup page.
// Branches reuses BPBranches (the real table) since a list is genuinely
// wanted here, with a no-op onAddBranch (no creation flow on this page).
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
import BPBranches from "../../admin/business-partners/components/BPBranches";
import { useBusinessPartnerView } from "../../admin/business-partners/hooks/useBusinessPartnerQueries";
import { MetricCard, MetricGrid } from "../../../components/ui/MetricCard";
import { useBusinessPartnerAnalytics } from "../hooks/useMachineTelemetryQueries";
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

  // Independent of the fleet-analytics query above — a slow/failed
  // profile fetch shouldn't block the KPI tiles or machine/activity
  // tables, and vice versa. useBusinessPartnerView guards its own
  // `enabled` on a non-empty id, same as useBusinessPartnerAnalytics.
  const { data: view, isLoading: isViewLoading } =
    useBusinessPartnerView(businessPartnerId);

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
              {/* KPI tiles take the left half as a 2x2 grid (columns={2},
                  not 4), the donut takes the right half — side by side in
                  one row instead of each stretching to the page's full
                  width, which left the donut looking lost in a mostly
                  empty wide card. */}
              <div className="machine-telemetry-bp-summary-row">
                <MetricGrid columns={2}>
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
              </div>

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

          {isViewLoading ? <p>Loading business partner profile…</p> : null}

          {view ? (
            <>
              <MetricGrid columns={2}>
                <MetricCard label="Branches" value={view.branches.length} />
                <MetricCard label="People" value={view.people.length} />
              </MetricGrid>

              <section>
                <h3>Main contact</h3>
                {view.primaryContact ? (
                  <div className="machine-telemetry-info-block">
                    <p className="machine-telemetry-info-primary">
                      {view.primaryContact.name}
                      {view.primaryContact.role
                        ? ` — ${view.primaryContact.role}`
                        : ""}
                    </p>
                    {view.primaryContact.phoneNumber ? (
                      <p>{view.primaryContact.phoneNumber}</p>
                    ) : null}
                    {view.primaryContact.email ? (
                      <p>{view.primaryContact.email}</p>
                    ) : null}
                  </div>
                ) : (
                  <p>No contact on file for this business partner.</p>
                )}
              </section>

              <section>
                <h3>Default address</h3>
                {view.primaryAddress ? (
                  <div className="machine-telemetry-info-block">
                    <p className="machine-telemetry-info-primary">
                      {view.primaryAddress.address}
                    </p>
                    <p>
                      {[
                        view.primaryAddress.city,
                        view.primaryAddress.state,
                        view.primaryAddress.country,
                      ]
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </p>
                    {view.primaryAddress.phoneNumber ? (
                      <p>{view.primaryAddress.phoneNumber}</p>
                    ) : null}
                    {view.primaryAddress.email ? (
                      <p>{view.primaryAddress.email}</p>
                    ) : null}
                  </div>
                ) : (
                  <p>No address on file for this business partner.</p>
                )}
              </section>

              <section>
                <h3>Branches ({view.branches.length})</h3>
                <BPBranches branches={view.branches} onAddBranch={() => {}} />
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
