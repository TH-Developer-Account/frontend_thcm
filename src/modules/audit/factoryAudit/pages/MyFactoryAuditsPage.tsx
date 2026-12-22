// modules/audit/factoryAudit/pages/MyFactoryAuditsPage.tsx
//
// Entry point for the auditor's own worklist: every assignment handed to
// them (GET /factory-audit/assignments/mine), each linking into its
// checklist. Field-use first screen — simple cards, not an admin table
// (mirrors how FactoryAuditListPage/FactoryAuditDashboardPage are built
// for admins vs. how this one is built for an auditor on their phone).

import { ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

import Card from "../../../../components/common/Card";
import { Badge } from "../../../../components/common/Badge";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import {
  factoryAuditContent as content,
  formatFactoryMessage as format,
} from "../content/factory-audit.content.ts";
import { FACTORY_AUDIT_ROUTES } from "../factory-audit.routes.ts";
import { useMyFactoryAssignments } from "../hooks/useFactoryAuditAssignments.ts";
import type { FactoryAssignmentStatus } from "../types/factory-execution.types.ts";
import {
  PageEmpty,
  PageError,
  PageLoading,
} from "../components/FactoryAuditPageStates";

const text = content.ui.myAssignments;

const STATUS_BADGE: Record<
  FactoryAssignmentStatus,
  { label: string; variant: "info" | "success" | "neutral" }
> = {
  ASSIGNED: { label: text.statusAssigned, variant: "info" },
  SUBMITTED: { label: text.statusSubmitted, variant: "success" },
  REASSIGNED: { label: text.statusReassigned, variant: "neutral" },
};

export default function MyFactoryAuditsPage() {
  const navigate = useNavigate();
  const assignmentsQuery = useMyFactoryAssignments();

  return (
    <PageSectionLayout className="audit-page">
      <PageHeader headerText={text.title} subtitleText={text.subtitle} />

      {assignmentsQuery.isLoading ? <PageLoading /> : null}

      {assignmentsQuery.isError ? (
        <PageError onRetry={() => assignmentsQuery.refetch()} />
      ) : null}

      {!assignmentsQuery.isLoading &&
      !assignmentsQuery.isError &&
      !assignmentsQuery.data?.length ? (
        <PageEmpty title={text.emptyTitle} help={text.emptyDescription} />
      ) : null}

      {assignmentsQuery.data?.length ? (
        <div className="audit-stack">
          {assignmentsQuery.data.map((assignment) => {
            const badge = STATUS_BADGE[assignment.status];
            return (
              <Card
                key={assignment.assignmentId}
                variant="outlined"
                padding="none"
                as="button"
                onClick={() =>
                  navigate(
                    FACTORY_AUDIT_ROUTES.assignments.checklist(
                      assignment.assignmentId,
                    ),
                  )
                }
                className="flex w-full items-center gap-3 px-4 py-3 text-left"
              >
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-fg">
                      {assignment.vendorName}
                    </span>
                    <Badge size="sm" variant={badge.variant}>
                      {badge.label}
                    </Badge>
                  </span>
                  <span className="block text-xs text-fg-secondary">
                    {assignment.vendorCode} ·{" "}
                    {format(text.scoredOf, {
                      scored: assignment.scoredCount,
                      total: assignment.totalCheckpoints,
                    })}
                  </span>
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-fg-muted"
                  aria-hidden="true"
                />
              </Card>
            );
          })}
        </div>
      ) : null}
    </PageSectionLayout>
  );
}
