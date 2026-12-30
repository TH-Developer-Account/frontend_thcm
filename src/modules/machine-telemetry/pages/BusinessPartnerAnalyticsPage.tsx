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
import { useBusinessPartnerAnalytics } from "../hooks/useMachineTelemetryQueries";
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

export default function BusinessPartnerAnalyticsPage() {
  const [selectedPartner, setSelectedPartner] =
    useState<BusinessPartnerOption | null>(null);

  const businessPartnerId = selectedPartner?.value ?? "";

  const { data, isLoading, error } = useBusinessPartnerAnalytics(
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
    if (!data || !data.activities.resolvable) return null;
    return data.activities.statusBreakdown.reduce(
      (sum, item) => sum + item.count,
      0,
    );
  }, [data]);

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

          {isLoading ? <p>Loading…</p> : null}
          {error ? (
            <p role="alert">Couldn't load this business partner's analytics.</p>
          ) : null}

          {data && view ? (
            <>
              <SectionHeader
                title="Machines"
                variant="accordion"
                defaultOpen={false}
              >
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

                <BPMachines businessPartnerId={businessPartnerId} />
              </SectionHeader>

              <SectionHeader
                title="Activities"
                variant="accordion"
                defaultOpen={false}
              >
                <MetricGrid columns={2}>
                  <MetricCard
                    label="Activities"
                    value={activitiesCount ?? undefined}
                    state={
                      activitiesCount === null ? "not-provided" : undefined
                    }
                  />
                </MetricGrid>

                <BPActivities businessPartnerId={businessPartnerId} />
              </SectionHeader>

              {/* Pie charts stay at the bottom, 50/50, unchanged from
                  before this request. */}
              <div className="machine-telemetry-bp-summary-row">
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
              </div>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
