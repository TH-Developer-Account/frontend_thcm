import type { ReactNode } from "react";
import { Banknote, HandCoins, Receipt, Users, Wallet } from "lucide-react";

import Card, { type CardSection } from "../../../../../components/common/Card";
import ReadOnlyField from "../../../../../components/forms/ReadOnlyField";

import BudgetShare from "../../components/activityFormView/BudgetShare";
import LineTableView from "../../components/activityFormView/LineTableView";
import type { EpcDetailResponse } from "../../types/epc.types";
import { formatCurrency, mapBudgetShareInfo } from "../../utils/formatters";
import { useEpfBudgetInfoQuery } from "../../queries/epf.queries";
import EpfForm from "./EpfForm";
import {
  mapBudgetInfoToFormValues,
  mapEpfLineItemsToTableRows,
} from "./epf.mapper";

type EpfSectionProps = {
  epcData: EpcDetailResponse;
  isEditing: boolean;
  onCancel: () => void;
  onSuccess: () => Promise<void>;
  /** Title of the ONE card this section renders (view and edit). */
  title?: ReactNode;
  /** Header actions of the card (e.g. the Edit button) — view mode only. */
  actions?: ReactNode;
};

const num = (value: unknown) => Number(value) || 0;
const money = (value: unknown) => formatCurrency(num(value)) || "--";

const EpfSection = ({
  epcData,
  isEditing,
  onCancel,
  onSuccess,
  title,
  actions,
}: EpfSectionProps) => {
  const epf = epcData.epf;
  const crf = epcData.crf;

  // Annual/available/alloted budget are MAP-calculated, live figures (see
  // kernel/budget/budgetTransaction.service.ts's getBudgetSummary) — they
  // move every time a commit/replenish happens against this BudgetMaster,
  // elsewhere in the app. They are deliberately NOT read from `epf.
  // annualBudget` / `epf.availableBudget` / `epf.allotedBudget` below: those
  // columns are only a snapshot taken at the moment this EPF was last
  // saved, and would silently go stale (or show 0, before an EPF even
  // exists yet). `budget_master_id` lives directly on the EPC
  // (EpcDetailResponse), so it's resolved from there rather than through
  // EPF/CRF — unlike useEpfForm.ts's getBudgetMasterId, which only has the
  // EPF/CRF fragments to fall back through, this component already has the
  // EPC itself.
  //
  // Called unconditionally, before either early return below, per the
  // Rules of Hooks — react-query dedupes this against the same query the
  // edit-mode EpfForm fires, so there's no duplicate request either way.
  const budgetQuery = useEpfBudgetInfoQuery(epcData.budget_master_id ?? null);
  const liveBudget = mapBudgetInfoToFormValues(budgetQuery.data);

  if (isEditing) {
    return (
      <EpfForm
        mode={epf ? "edit" : "create"}
        epcId={epcData.id}
        crfId={crf?.id}
        epfId={epf?.id}
        initialData={epf}
        crfData={crf}
        onCancel={onCancel}
        onSuccess={onSuccess}
        title={title}
      />
    );
  }

  if (!epf) {
    return (
      <Card title={title} actions={actions}>
        <div className="epf-section--full" style={{ marginBottom: "1rem" }}>
          <BudgetShare
            eventCost={0}
            dealerName={null}
            dealerPercent={0}
            dealerShare={0}
            tataHitachiPercent={0}
            tataHitachiShare={0}
            availableBudget={liveBudget.availableBudget}
            loading={budgetQuery.isLoading}
            error={budgetQuery.isError}
            onRetry={() => budgetQuery.refetch()}
          />
        </div>
        <p className="epf-empty-message">
          No EPF has been created for this EPC yet.
        </p>
      </Card>
    );
  }

  const { shareInfo } = mapBudgetShareInfo({
    eventBudget: epf.eventBudget,
    annualBudget: liveBudget.annualBudget,
    availableBudget: liveBudget.availableBudget,
    allotedBudget: liveBudget.allotedBudget,
    dealerName: epf.dealerName,
    tataHitachiPoAmount: epf.tataHitachiPoAmount,
    dealerPercent: epf.dealerPercent,
  });

  const lineItemCount = epf.lineItems?.length ?? 0;

  const externalParticipants = num(epf.externalParticipants);
  const internalParticipants = num(epf.internalParticipants);

  // Same five sections, in the same order, as the EPF form — so the view and
  // the form line up.
  const sections: CardSection[] = [
    {
      id: "summary",
      title: "Budget Summary",
      Icon: Wallet,
      className: "epf-section--full",
      children: (
        <BudgetShare
          eventCost={shareInfo.eventBudget ?? 0}
          dealerName={shareInfo.dealerName}
          dealerPercent={shareInfo.dealerPercent}
          dealerShare={shareInfo.dealerShare}
          tataHitachiPercent={shareInfo.tataHitachiPercent}
          tataHitachiShare={shareInfo.tataHitachiShare}
          availableBudget={liveBudget.availableBudget}
          loading={budgetQuery.isLoading}
          error={budgetQuery.isError}
          onRetry={() => budgetQuery.refetch()}
        />
      ),
    },
    {
      id: "overheads",
      title: "Event Cost Overheads",
      Icon: Receipt,
      className: "epf-section--full",
      actions: (
        <span className="line-item-editor-count">
          {lineItemCount} {lineItemCount === 1 ? "item" : "items"}
        </span>
      ),
      children: lineItemCount ? (
        <LineTableView
          data={mapEpfLineItemsToTableRows(epf.lineItems)}
          showGrandTotal
          grandTotalLabel="Event Cost Overheads Grand Total:"
        />
      ) : (
        <p className="epf-empty-message">No event cost overheads added.</p>
      ),
    },
    {
      id: "participants",
      title: "Participants",
      Icon: Users,
      children: (
        <div className="epf-card-fields">
          <ReadOnlyField label="External" value={externalParticipants} />
          <ReadOnlyField label="Internal" value={internalParticipants} />
          <ReadOnlyField
            label="Total"
            value={externalParticipants + internalParticipants}
          />
        </div>
      ),
    },
    {
      id: "dealer",
      title: "Dealer Info",
      Icon: HandCoins,
      children: (
        <>
          <div className="epf-card-fields epf-card-fields--2">
            <div className="epf-card-field-wide">
              <ReadOnlyField label="Dealer name" value={epf.dealerName} />
            </div>
            <ReadOnlyField
              label="Dealer"
              value={`${shareInfo.dealerPercent}%`}
            />
            <ReadOnlyField
              label="Tata Hitachi"
              value={`${shareInfo.tataHitachiPercent}%`}
            />
            <ReadOnlyField
              label="Dealer share"
              value={money(shareInfo.dealerShare)}
            />
            <ReadOnlyField
              label="Tata Hitachi share"
              value={money(shareInfo.tataHitachiShare)}
            />
          </div>

          <progress
            className="epf-share-progress"
            value={shareInfo.dealerPercent}
            max={100}
            aria-label={`Dealer share ${shareInfo.dealerPercent}%`}
          >
            {shareInfo.dealerPercent}%
          </progress>
        </>
      ),
    },
    {
      id: "budget",
      title: "Budget",
      Icon: Banknote,
      children: (
        <div className="epf-card-fields epf-card-fields--2">
          <ReadOnlyField
            label="CRF total"
            value={money((epf as { crfTotal?: number | string }).crfTotal)}
          />
          <ReadOnlyField label="Event budget" value={money(epf.eventBudget)} />
          <ReadOnlyField
            label="Annual budget"
            value={money(liveBudget.annualBudget)}
          />
          <ReadOnlyField
            label="Available"
            value={money(liveBudget.availableBudget)}
          />
          <ReadOnlyField
            label="Allotted"
            value={money(liveBudget.allotedBudget)}
          />
          <ReadOnlyField
            label="Tata Hitachi PO amount"
            value={money(epf.tataHitachiPoAmount)}
          />
        </div>
      ),
    },
  ];

  // The ONLY card on the tab: title + Edit button in its header, the five
  // collapsible sections inside it.
  return (
    <Card
      className="epf-sections-card"
      title={title}
      actions={actions}
      sections={sections}
    />
  );
};

export default EpfSection;
