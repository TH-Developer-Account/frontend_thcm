import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import BusinessPartnerAsyncSelect, {
  type BusinessPartnerOption,
} from "../../admin/users/BusinessPartnerAsyncSelect";
import BPMachines from "../../admin/business-partners/components/BPMachines";
import BPActivities from "../../admin/business-partners/components/BPActivities";
import { useBusinessPartnerView } from "../../admin/business-partners/hooks/useBusinessPartnerQueries";
import type {
  BPAddressViewModel,
  BPContactViewModel,
} from "../../admin/business-partners/utils/bp.types";
import SectionHeader from "../../../components/common/SectionHeader";
import { Badge } from "../../../components/common/Badge";
import { MetricCard, MetricGrid } from "../../../components/ui/MetricCard";
import SimpleViewTable, {
  type SimpleTableColumn,
} from "../../../components/ui/tables/SimpleViewTable";
import TruncatedCell from "../../../components/ui/tables/TruncatedCell";
import {
  useBusinessPartnerMachineAnalytics,
  useBusinessPartnerActivityAnalytics,
} from "../hooks/useMachineTelemetryQueries";
import { BreakdownDonutChart } from "../components/BreakdownDonutChart";

const FALLBACK_VALUE = "—";

// Matches the backend's DEFAULT_STALE_THRESHOLD_DAYS
// (@shared/utils/machineStatus.ts) — kept as a plain display constant here
// rather than importing it, since this is presentational copy, not a value
// this page computes with. If that default ever changes, update this text
// too.
const STALE_THRESHOLD_DAYS = 7;

// Plain ₹ formatting, en-IN grouping (lakh/crore separators) — matches
// MetricCard's own doc comment example ("₹ 48,00,000"), and MetricCard
// never computes business figures itself, so this lives here rather than
// in that component.
function formatCurrency(value: number | undefined): string {
  if (value === undefined) return FALLBACK_VALUE;
  return `₹${value.toLocaleString("en-IN")}`;
}

// Role -> badge tone. Owner outranks Main Contact outranks a plain Contact,
// matching BPContact.tsx's existing getRoleBadgeVariant for the same
// BPContactViewModel.role field, so a contact reads the same tone here as
// it does on the admin edit page.
function contactRoleTone(
  contact: BPContactViewModel,
): "success" | "info" | "neutral" {
  if (contact.isOwner) return "success";
  if (contact.isMainContact) return "info";
  return "neutral";
}

// Read-only columns for the Contacts table — a trimmed version of
// BPContact.tsx's own column set (name/role/phone/email), minus the
// set-main-contact/remove actions that page's columns carry: this is a
// rollup view, not an editor.
const CONTACT_COLUMNS: SimpleTableColumn<BPContactViewModel>[] = [
  {
    key: "name",
    header: "Name",
    widthUnits: 3,
    render: (contact) => contact.name,
  },
  {
    key: "role",
    header: "Role",
    widthUnits: 2,
    render: (contact) => (
      <Badge variant={contactRoleTone(contact)} text={contact.role} />
    ),
  },
  {
    key: "phoneNumber",
    header: "Phone",
    widthUnits: 2,
    render: (contact) => contact.phoneNumber || FALLBACK_VALUE,
  },
  {
    key: "email",
    header: "Email",
    widthUnits: 3,
    render: (contact) => contact.email || FALLBACK_VALUE,
  },
  {
    key: "keyInformation",
    header: "Key Information",
    widthUnits: 3,
    render: (contact) => (
      <TruncatedCell
        text={contact.keyInformation}
        emptyValue={FALLBACK_VALUE}
      />
    ),
  },
];

// Read-only columns for the Addresses table.
const ADDRESS_COLUMNS: SimpleTableColumn<BPAddressViewModel>[] = [
  {
    key: "address",
    header: "Address",
    widthUnits: 3,
    render: (address) =>
      address.label ? `${address.label} — ${address.address}` : address.address,
  },
  {
    key: "location",
    header: "City / State / Country",
    widthUnits: 2,
    render: (address) =>
      [address.city, address.state, address.country]
        .filter(Boolean)
        .join(", ") || FALLBACK_VALUE,
  },
  {
    key: "phoneNumber",
    header: "Phone",
    widthUnits: 2,
    render: (address) => address.phoneNumber || FALLBACK_VALUE,
  },
  {
    key: "email",
    header: "Email",
    widthUnits: 2,
    render: (address) => address.email || FALLBACK_VALUE,
  },
  {
    key: "isDefault",
    header: "Default",
    widthUnits: 1,
    render: (address) =>
      address.isDefault ? <Badge variant="success" text="Default" /> : null,
  },
];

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
  // The selected BP lives in the URL (?businessPartnerId=...), not in
  // useState. Clicking a machine row below navigates to
  // /machine-telemetry/machines/:serialNumber — a real route change that
  // unmounts this page — so a plain useState here would reset to null the
  // moment the user hits the browser's back button, forcing them to
  // re-search the same BP every time. The URL survives that unmount/
  // remount (and a refresh, and a shared link) for free, which is why
  // it's the source of truth instead of a second place (sessionStorage,
  // a context) this page would have to keep in sync by hand.
  const [searchParams, setSearchParams] = useSearchParams();
  const businessPartnerId = searchParams.get("businessPartnerId") ?? "";

  const handlePartnerChange = (partner: BusinessPartnerOption | null) => {
    // `replace: true` — picking a different BP refines this same page
    // rather than visiting a new one, so it shouldn't add a back-button
    // stop of its own. The forward navigation that back-button *should*
    // return through is the one below (navigate() into a machine's
    // detail page), which stays a normal push.
    setSearchParams(partner ? { businessPartnerId: partner.value } : {}, {
      replace: true,
    });
  };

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

  // BusinessPartnerAsyncSelect only needs {value, label} to render its
  // selected option — reconstructed from `view` rather than kept as its
  // own piece of state, since the URL's businessPartnerId is already the
  // single source of truth above and this would otherwise be a second
  // copy of the same selection to keep in sync. Falls back to the raw id
  // as the label for the brief window before `view` resolves, so the
  // select box isn't empty while "Loading business partner…" is showing.
  const selectedPartnerOption: BusinessPartnerOption | null = useMemo(() => {
    if (!businessPartnerId) return null;
    return {
      value: businessPartnerId,
      label:
        view?.partner.bpName ?? view?.partner.bpShortName ?? businessPartnerId,
      bpType: view?.partner.bpType ?? undefined,
      officeType: view?.partner.officeType ?? undefined,
      bpCode: view?.partner.s4Id ?? undefined,
    };
  }, [businessPartnerId, view]);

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
        value={selectedPartnerOption}
        onChange={handlePartnerChange}
      />

      {!businessPartnerId ? (
        <p>Search for a business partner above to see its analytics.</p>
      ) : (
        <>
          {isViewLoading ? <p>Loading business partner…</p> : null}

          {/* The BP Info accordion used to also show a status badge and a
              BP Type / Office Type / Joined On meta strip — dropped per
              request, keeping only the name (with its code alongside) as
              a lightweight heading above the Contacts/Addresses tables,
              which are the reason this accordion exists. Main contact /
              default address are not a single "primary" block each: a BP
              can have several of both, so they're full tables
              (view.contacts / view.addresses, not just
              view.primaryContact / view.primaryAddress) via
              SimpleViewTable — a plain scrollable listing with no
              sorting/pagination, exactly suited to a bounded, read-only
              rollup like this. Both the accordion's own content area and
              each table scroll independently
              (.machine-telemetry-accordion-scroll / SimpleViewTable's own
              maxHeight), so a BP with many contacts/addresses doesn't
              push the rest of the page down indefinitely. */}
          {view ? (
            <SectionHeader
              title="Business Partner Details"
              variant="accordion"
              defaultOpen={true}
              contentClassName="machine-telemetry-accordion-scroll"
            >
              <div className="machine-telemetry-bp-header-top">
                <h3 className="machine-telemetry-bp-name">
                  {view.partner.bpName ?? view.partner.bpShortName}
                  {view.partner.s4Id ? (
                    <span className="machine-telemetry-bp-code">
                      {" "}
                      ({view.partner.s4Id})
                    </span>
                  ) : null}
                </h3>
              </div>

              <div className="machine-telemetry-bp-header-grid">
                <div>
                  <h4>Contacts</h4>
                  <SimpleViewTable
                    data={view.contacts}
                    getRowId={(contact) => contact.id}
                    columns={CONTACT_COLUMNS}
                    maxHeight="240px"
                    emptyTitle="No contacts on file"
                    emptyDescription="This business partner has no contacts on record."
                    ariaLabel="Contacts"
                  />
                </div>

                <div>
                  <h4>Addresses</h4>
                  <SimpleViewTable
                    data={view.addresses}
                    getRowId={(address) => address.id}
                    columns={ADDRESS_COLUMNS}
                    maxHeight="240px"
                    emptyTitle="No addresses on file"
                    emptyDescription="This business partner has no addresses on record."
                    ariaLabel="Addresses"
                  />
                </div>
              </div>
            </SectionHeader>
          ) : null}

          {view ? (
            <>
              <SectionHeader
                title="Activities"
                variant="accordion"
                defaultOpen={false}
                contentClassName="machine-telemetry-accordion-scroll"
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
              <SectionHeader
                title="Machines"
                variant="accordion"
                defaultOpen={false}
                contentClassName="machine-telemetry-accordion-scroll"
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
                        description={`Reported within the last ${STALE_THRESHOLD_DAYS} days.`}
                        state={isMachineLoading ? "loading" : undefined}
                      />
                      <MetricCard
                        label="Stale"
                        value={machineData?.kpis.stale}
                        tone="warning"
                        description={`Last reported more than ${STALE_THRESHOLD_DAYS} days ago.`}
                        state={isMachineLoading ? "loading" : undefined}
                      />
                      <MetricCard
                        label="Never reported"
                        value={machineData?.kpis.neverReported}
                        tone="blocked"
                        description="No telemetry received for this machine yet."
                        state={isMachineLoading ? "loading" : undefined}
                      />
                      <MetricCard
                        label="Total Revenue"
                        value={
                          machineData
                            ? formatCurrency(machineData.kpis.totalRevenue)
                            : undefined
                        }
                        tone="brand"
                        description="Sum of invoice value across every machine for this business partner."
                        state={isMachineLoading ? "loading" : undefined}
                      />
                    </MetricGrid>
                  )}
                </div>

                <BPMachines businessPartnerId={businessPartnerId} />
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
