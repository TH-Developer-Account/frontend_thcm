// modules/machine-telemetry/pages/BusinessPartnerAnalyticsPage.tsx
//
// New 4th page in the Machine Telemetry sidebar: search/pick a Business
// Partner, see a single header card (name, basic info, main contact,
// default address), then two collapsible accordions — Machines (its KPI
// tiles + the BPMachines listing) and Activities (its KPI tile + the
// BPActivities listing) — and finally the two breakdown donuts
// (model-wise fleet, activity status) side by side at the bottom.
//
// Branches and People are deliberately NOT on this page: both the metric
// tiles and the branches listing were dropped per request — this page's
// job is machines + activities for a BP, and BusinessPartnerView.tsx (the
// admin edit page) already owns branches/people as editable data, so
// there's no second, read-only copy of that to keep in sync here.
//
// No usage-trend chart here — the Utilization page already covers that
// (and lets you compare several machines), so repeating it here would
// just be two charts answering the same question.
//
// Three independent concerns, each owning its own query, same spirit as
// DataHealthPage:
//   - the BP profile query (name/contact/address) — useBusinessPartnerView
//   - the machine-side analytics query (KPIs, model breakdown) — fast,
//     DB-only — useBusinessPartnerMachineAnalytics
//   - the activity-side analytics query (status breakdown) — slower,
//     Mobility-backed — useBusinessPartnerActivityAnalytics
// A slow/failed call on any one never blocks the others — and neither
// analytics query blocks the BPMachines/BPActivities tables inside the
// accordions, which fetch independently again.
//
// Machine vs. activity analytics used to be ONE combined
// useBusinessPartnerAnalytics call (one backend endpoint, one
// Promise.all on the server). Split into two hooks/endpoints because the
// activity side's Mobility call can take noticeably longer than the
// machine side's plain DB reads, and there's no reason the Machines
// accordion + "Models in fleet" donut should sit behind a blanket
// "Loading…" just because Activities hasn't resolved yet. Each side now
// shows its own skeleton (MetricCard's built-in state="loading", which
// already uses this design system's shimmer convention — see
// ReadOnlyEmptyValue/readonly-empty-loading in components/forms/
// ReadOnlyField.tsx / styles/input.css — plus a small donut-shaped
// skeleton block reusing that same shimmer for the two charts at the
// bottom) and its own error state, independent of the other.
//
// Header card / contact / address come from useBusinessPartnerView — the
// same hook BusinessPartnerView.tsx (the BP admin edit page) uses —
// rather than a new endpoint, since that view model already resolves
// exactly what's needed:
//   - partner: BusinessPartnerDetail        -> name + basic info
//   - primaryContact: BPContactViewModel|null -> main contact
//   - primaryAddress: BPAddressViewModel|null -> default address
//
// Main contact / default address render as plain read-only text in the
// header card, not the full BPContactCard/BPAddressCard — those drag in
// add/remove/set-default mutations that have no business on a read-only
// rollup page.
//
// Activities count is derived here (sum of the status breakdown) rather
// than asking the backend for a redundant total — it's already resolvable
// from data the page has, and the backend's `resolvable: false` case
// (no S/4 ID) is preserved as "not available" rather than a fake 0.
//
// Machines/Activities accordions use components/common/SectionHeader's
// existing `variant="accordion"` rather than a new collapsible component
// or the separate AccordionItem compound component (that one's for a
// *group* of panels sharing one open/close state — these two are
// independent, so SectionHeader's single-section accordion is the right
// fit, and it's already used elsewhere in this design system). Both
// default collapsed (defaultOpen={false}) per request, so the page opens
// on just the BP info card and the two accordion headers.
//
// ASSUMPTIONS — unverified, please check before wiring this into the
// router:
//   1. Import paths below assume machine-telemetry, business-partners and
//      admin are sibling module folders (this module's own file headers
//      elsewhere say "modules/machine-telemetry/..."), and that
//      components/ui/MetricCard, components/common/Card and
//      components/common/SectionHeader sit three levels up from
//      modules/machine-telemetry/pages/. Adjust if your layout differs.
//   2. BPMachines/BPActivities are assumed to be named exports (matching
//      DataHealthSummary/MachineDirectory's named-export convention this
//      module already uses) — switch to default imports if they aren't.
import { useMemo, useState } from "react";

import BusinessPartnerAsyncSelect, {
  type BusinessPartnerOption,
} from "../../admin/users/BusinessPartnerAsyncSelect";
import BPMachines from "../../admin/business-partners/components/BPMachines";
import BPActivities from "../../admin/business-partners/components/BPActivities";
import { useBusinessPartnerView } from "../../admin/business-partners/hooks/useBusinessPartnerQueries";
import Card from "../../../components/common/Card";
import SectionHeader from "../../../components/common/SectionHeader";
import { MetricCard, MetricGrid } from "../../../components/ui/MetricCard";
import {
  useBusinessPartnerMachineAnalytics,
  useBusinessPartnerActivityAnalytics,
} from "../hooks/useMachineTelemetryQueries";
import { BreakdownDonutChart } from "../components/BreakdownDonutChart";

const FALLBACK_VALUE = "—";

function formatJoinedOn(value?: string | null): string {
  if (!value) return FALLBACK_VALUE;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return FALLBACK_VALUE;
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// Donut-shaped placeholder for "Models in fleet" / "Activities by
// status" while their query is in flight. Reuses the same shimmer
// convention as MetricCard's state="loading" (readonly-empty-loading) —
// see machine-telemetry.css's .machine-telemetry-donut-skeleton, which
// draws from the same --color-skeleton-* tokens and readonly-shimmer
// keyframe rather than inventing a new animation.
function DonutSkeleton() {
  return (
    <div
      className="machine-telemetry-donut-skeleton"
      role="status"
      aria-label="Loading chart"
    />
  );
}

export default function BusinessPartnerAnalyticsPage() {
  const [selectedPartner, setSelectedPartner] =
    useState<BusinessPartnerOption | null>(null);

  const businessPartnerId = selectedPartner?.value ?? "";

  // Fast, DB-only: KPIs + model breakdown. Independent of the activity
  // query below — this one renders as soon as it resolves, regardless of
  // how long Mobility takes.
  const {
    data: machineData,
    isLoading: isMachineLoading,
    error: machineError,
  } = useBusinessPartnerMachineAnalytics(
    businessPartnerId,
    {},
    { enabled: Boolean(businessPartnerId) },
  );

  // Slower, Mobility-backed: activity status breakdown.
  const {
    data: activityData,
    isLoading: isActivityLoading,
    error: activityError,
  } = useBusinessPartnerActivityAnalytics(
    businessPartnerId,
    {},
    { enabled: Boolean(businessPartnerId) },
  );

  const { data: view, isLoading: isViewLoading } =
    useBusinessPartnerView(businessPartnerId);

  // Sum of the status breakdown rather than a separate backend field —
  // the breakdown already carries this, and `resolvable: false` (no S/4
  // ID) stays distinguishable from a genuine zero.
  const activitiesCount = useMemo(() => {
    if (!activityData || !activityData.activities.resolvable) return null;
    return activityData.activities.statusBreakdown.reduce(
      (sum, item) => sum + item.count,
      0,
    );
  }, [activityData]);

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
          {isViewLoading ? <p>Loading business partner…</p> : null}

          {/* Header card: identity + basic info + main contact + default
              address, all in one card — this is the first thing shown,
              everything else (numbers, charts, listings) follows below it. */}
          {view ? (
            <Card
              padding="default"
              className="machine-telemetry-bp-header-card"
            >
              <div className="machine-telemetry-bp-header-top">
                <h3 className="machine-telemetry-bp-name">
                  {view.partner.bpName ?? view.partner.bpShortName}
                </h3>
                <span
                  className={`machine-telemetry-bp-status machine-telemetry-bp-status--${
                    view.partner.isActive ? "active" : "inactive"
                  }`}
                >
                  {view.partner.isActive ? "Active" : "Inactive"}
                </span>
              </div>

              <div className="machine-telemetry-bp-header-meta">
                <div>
                  <span className="machine-telemetry-bp-header-label">
                    BP Type
                  </span>
                  <span>{view.partner.bpType ?? FALLBACK_VALUE}</span>
                </div>
                <div>
                  <span className="machine-telemetry-bp-header-label">
                    Office Type
                  </span>
                  <span>
                    {view.partner.officeType?.replaceAll("_", " ") ??
                      FALLBACK_VALUE}
                  </span>
                </div>
                <div>
                  <span className="machine-telemetry-bp-header-label">
                    Joined On
                  </span>
                  <span>{formatJoinedOn(view.partner.joinedOn)}</span>
                </div>
              </div>

              <div className="machine-telemetry-bp-header-grid">
                <div>
                  <h4>Main contact</h4>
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
                </div>

                <div>
                  <h4>Default address</h4>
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
                          .join(", ") || FALLBACK_VALUE}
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
                </div>
              </div>
            </Card>
          ) : null}

          {view ? (
            <>
              {/* Machines and Activities each get one accordion: their
                  own KPI tiles sit directly above their own listing, so
                  the numbers and the rows they summarize collapse and
                  expand together as one unit. Branches/People are gone
                  from this page entirely (dropped per request, not just
                  hidden) — the BP header card above is already where
                  identity/contact/address live, and the branches listing
                  added nothing beyond what BusinessPartnerView.tsx (the
                  admin edit page) already covers for that data.
                  Both default collapsed so this page opens on just the
                  BP info card and the two accordion headers — nothing
                  heavy fetches/renders until a user actually opens one
                  (BPMachines/BPActivities only mount their DataTable once
                  SectionHeader's content isn't `hidden`).

                  The KPI tiles below render from their own
                  machine/activity query independent of one another —
                  each tile shows MetricCard's built-in loading shimmer
                  until its own query resolves, rather than the whole
                  page waiting on both. */}
              <SectionHeader
                title="Machines"
                variant="accordion"
                defaultOpen={false}
              >
                <div className="machine-telemetry-accordion-metrics">
                  {machineError ? (
                    <p role="alert">Couldn't load machine metrics.</p>
                  ) : (
                    <MetricGrid columns={4}>
                      <MetricCard
                        label="Total machines"
                        value={machineData?.kpis.totalMachines}
                        state={isMachineLoading ? "loading" : undefined}
                      />
                      <MetricCard
                        label="Healthy"
                        value={machineData?.kpis.healthy}
                        tone="success"
                        state={isMachineLoading ? "loading" : undefined}
                      />
                      <MetricCard
                        label="Stale"
                        value={machineData?.kpis.stale}
                        tone="warning"
                        state={isMachineLoading ? "loading" : undefined}
                      />
                      <MetricCard
                        label="Never reported"
                        value={machineData?.kpis.neverReported}
                        tone="blocked"
                        state={isMachineLoading ? "loading" : undefined}
                      />
                    </MetricGrid>
                  )}
                </div>

                <BPMachines businessPartnerId={businessPartnerId} />
              </SectionHeader>

              <SectionHeader
                title="Activities"
                variant="accordion"
                defaultOpen={false}
              >
                <div className="machine-telemetry-accordion-metrics">
                  {activityError ? (
                    <p role="alert">Couldn't load activity metrics.</p>
                  ) : (
                    <MetricGrid columns={2}>
                      <MetricCard
                        label="Activities"
                        value={activitiesCount ?? undefined}
                        state={
                          isActivityLoading
                            ? "loading"
                            : activitiesCount === null
                              ? "not-provided"
                              : undefined
                        }
                      />
                    </MetricGrid>
                  )}
                </div>

                <BPActivities businessPartnerId={businessPartnerId} />
              </SectionHeader>

              {/* Pie charts stay at the bottom, 50/50, unchanged from
                  before this request — each now renders off its own
                  query's loading/error/data state instead of the page's
                  old single combined one. */}
              <div className="machine-telemetry-bp-summary-row">
                <section>
                  <h3>Models in fleet</h3>
                  {isMachineLoading ? (
                    <DonutSkeleton />
                  ) : machineError ? (
                    <p role="alert">Couldn't load the model breakdown.</p>
                  ) : machineData ? (
                    <BreakdownDonutChart
                      data={machineData.modelBreakdown.map((item) => ({
                        label: item.modelName ?? "Unknown model",
                        count: item.machineCount,
                      }))}
                      emptyMessage="No machines on file for this business partner."
                    />
                  ) : null}
                </section>

                <section>
                  <h3>Activities by status</h3>
                  {isActivityLoading ? (
                    <DonutSkeleton />
                  ) : activityError ? (
                    <p role="alert">Couldn't load the activity breakdown.</p>
                  ) : activityData ? (
                    activityData.activities.resolvable ? (
                      <BreakdownDonutChart
                        data={activityData.activities.statusBreakdown.map(
                          (item) => ({
                            label: item.activityStatusName,
                            count: item.count,
                          }),
                        )}
                        emptyMessage="No activities in this period."
                      />
                    ) : (
                      <p>
                        Activities can't be resolved for this business partner
                        (no S/4 ID on file).
                      </p>
                    )
                  ) : null}
                </section>
              </div>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
