// modules/audit/factoryAudit/pages/FactoryChecklistTemplateViewPage.tsx
//
// Read-only template view (/audit/factory/templates/:templateId). Mirrors
// Dealer's DealerChecklistTemplateViewPage.tsx: the shared preview in its
// expandable "view" variant, with header actions that follow the
// template's own lifecycle.
//
//   DRAFT      Edit draft
//   PUBLISHED  New version
//
// Two differences from Dealer's view page, both because Factory's
// backend doesn't support them (see useFactoryChecklistTemplateEditor.ts's
// header comment): no Archive action (and so no confirm modal — "New
// version" fires straight away, same as the listing's own New version
// action) and no reference-photo upload, so referencePhotos is omitted.
//
// layout="sections", not Dealer's "flat": Factory checklists are
// Section → Checkpoint, matching AuditTemplateBuilder's own layout prop
// in CreateFactoryTemplatePage.tsx.

import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, FilePlus2, FileWarning, Pencil } from "lucide-react";

import { Alert } from "../../../../components/common/Alert";
import Button from "../../../../components/common/Button";
import { Badge } from "../../../../components/common/Badge";
import {
  CardEmpty,
  CardSkeleton,
} from "../../../../components/ui/CardSkeleton";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import AuditTemplatePreview from "../../shared/templates/AuditTemplatePreview";
import {
  getTemplateStatusBadgeVariant,
  getTemplateStatusLabel,
} from "../../shared/templates/audit-template.constants.ts";
import { FACTORY_AUDIT_ROUTES } from "../factory-audit.routes.ts";
import { useFactoryAuditAccess } from "../hooks/useFactoryAuditAccess.ts";
import { useFactoryChecklistTemplate } from "../hooks/useFactoryChecklistTemplateEditor.ts";
import { useCreateFactoryChecklistTemplateVersion } from "../hooks/useFactoryChecklistTemplates.ts";
import {
  FACTORY_TEMPLATE_DETAIL_FIELDS,
  FACTORY_TEMPLATE_PARAMETER_FIELDS,
} from "../config/factory-template.config.ts";
import { mapFactoryTemplateToBuilderValues } from "../utils/factory-template.mappers.ts";

export default function FactoryChecklistTemplateViewPage() {
  const navigate = useNavigate();
  const { templateId } = useParams<{ templateId: string }>();
  const permissions = useFactoryAuditAccess();
  const templateQuery = useFactoryChecklistTemplate(templateId);
  const template = templateQuery.data;

  const newVersionMutation = useCreateFactoryChecklistTemplateVersion();

  const previewValues = useMemo(
    () => (template ? mapFactoryTemplateToBuilderValues(template) : null),
    [template],
  );

  const canManage = permissions.canManageTemplates && Boolean(template);
  const isDraft = template?.status === "DRAFT";
  const isReadOnlyVersion = Boolean(template) && !isDraft;

  const handleNewVersion = () => {
    if (!template || newVersionMutation.isPending) return;
    newVersionMutation.mutate(template.id, {
      onSuccess: (draft) =>
        navigate(FACTORY_AUDIT_ROUTES.template.edit(draft.id)),
    });
  };

  return (
    <PageSectionLayout className="factory-audit-page">
      <PageHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-eyebrow text-(--color-brand)">
              Checklist template
            </span>
            <h1 className="truncate text-page-title text-(--color-text-primary)">
              {template?.name ?? "Template"}
            </h1>
            {template ? (
              <div className="flex flex-wrap items-center gap-2 text-body-sm text-(--color-text-secondary)">
                <Badge
                  variant={getTemplateStatusBadgeVariant(template.status)}
                  text={`● ${getTemplateStatusLabel(template.status)}`}
                />
                <span>v{template.version}</span>
                <span>· {template.processCategory}</span>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              text="Back to library"
              variant="outline"
              Icon={ArrowLeft}
              onClick={() => navigate(FACTORY_AUDIT_ROUTES.template.list)}
            />
            {canManage && isDraft && template ? (
              <Button
                text="Edit draft"
                variant="brand"
                Icon={Pencil}
                onClick={() =>
                  navigate(FACTORY_AUDIT_ROUTES.template.edit(template.id))
                }
              />
            ) : null}
            {canManage && isReadOnlyVersion ? (
              <Button
                text="New version"
                variant="brand"
                Icon={FilePlus2}
                loading={newVersionMutation.isPending}
                onClick={handleNewVersion}
              />
            ) : null}
          </div>
        </div>
      </PageHeader>

      {templateQuery.isLoading ? (
        <CardSkeleton />
      ) : templateQuery.isError || !previewValues ? (
        <CardEmpty
          title="Template unavailable"
          description={getAuditActionErrorMessage(
            templateQuery.error,
            "template",
          )}
          Icon={FileWarning}
        />
      ) : (
        <>
          {isReadOnlyVersion ? (
            <Alert
              variant="info"
              type="banner"
              title="This version is published and read-only"
              description={
                canManage
                  ? "To make changes, create a new version. Audits already created keep the version they started with."
                  : "Audits already created keep the version they started with."
              }
            />
          ) : null}
          <AuditTemplatePreview
            values={previewValues}
            layout="sections"
            variant="view"
            detailFields={FACTORY_TEMPLATE_DETAIL_FIELDS}
            parameterFields={FACTORY_TEMPLATE_PARAMETER_FIELDS}
            summaryTitle="Final summary"
          />
        </>
      )}
    </PageSectionLayout>
  );
}
