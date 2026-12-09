// modules/audit/factoryAudit/pages/CreateFactoryTemplatePage.tsx
//
// Create (/templates/create) and edit (/templates/:templateId/edit).
// Thin route-level wrapper — mirrors Dealer's CreateChecklistTemplatePage.
// All builder behaviour lives in the shared builder; this file only wires
// Factory's config, scoreMode and save/publish handlers into it.
//
// Only DRAFT templates are editable. Opening the edit URL of a published
// version redirects — there is no read-only view page in this module's
// current scope, so it goes back to the listing rather than a 404.
//
// Header uses PageHeader's headerText/navigation (breadcrumbs) + subtitleText
// props, matching Dealer Audit's pages. Breadcrumb now includes a
// "Templates" level linking to the listing page (FactoryTemplateListPage) —
// restored now that page exists; cancel/publish/"start a new template" all
// return there too, so the admin lands back on the library instead of a
// blank Create form.

import { Navigate, useNavigate, useParams } from "react-router-dom";
import { FileWarning } from "lucide-react";

import Button from "../../../../components/common/Button";
import {
  CardEmpty,
  CardSkeleton,
} from "../../../../components/ui/CardSkeleton";
import { PageHeader } from "../../../../components/ui/PageHeader";
import PageSectionLayout from "../../../../layout/PageSectionLayout";
import AuditTemplateBuilder from "../../shared/templates/AuditTemplateBuilder";
import { FACTORY_AUDIT_ROUTES } from "../factory-audit.routes.ts";
import { useFactoryChecklistTemplateEditor } from "../hooks/useFactoryChecklistTemplateEditor.ts";
import {
  FACTORY_TEMPLATE_DETAIL_FIELDS,
  FACTORY_TEMPLATE_PARAMETER_FIELDS,
} from "../config/factory-template.config.ts";
import { mapServerErrorsToFormErrors } from "../utils/factory-template.mappers.ts";

export default function CreateFactoryTemplatePage() {
  const navigate = useNavigate();
  const { templateId } = useParams<{ templateId: string }>();
  const isEditMode = Boolean(templateId);
  const editor = useFactoryChecklistTemplateEditor(templateId);

  const goToListing = () => navigate(FACTORY_AUDIT_ROUTES.template.list);
  const goToCreate = () => navigate(FACTORY_AUDIT_ROUTES.template.create);

  if (isEditMode && editor.isReadOnlyVersion) {
    return <Navigate to={FACTORY_AUDIT_ROUTES.template.list} replace />;
  }

  const pageTitle = isEditMode
    ? "Edit checklist template"
    : "Create checklist template";

  const header = (
    <PageHeader
      headerText={pageTitle}
      subtitleText={
        editor.template
          ? `${editor.template.name} · v${editor.template.version}`
          : undefined
      }
      navigation={{
        variant: "breadcrumbs",
        ariaLabel: `${pageTitle} page location`,
        separator: "›",
        breadcrumbs: [
          { label: "Home Screen", href: "/" },
          { label: "Dashboard", href: FACTORY_AUDIT_ROUTES.dashboard },
          { label: "Templates", href: FACTORY_AUDIT_ROUTES.template.list },
          { label: pageTitle },
        ],
      }}
    />
  );

  if (editor.isLoading) {
    return (
      <PageSectionLayout className="factory-audit-page">
        {header}
        <CardSkeleton />
      </PageSectionLayout>
    );
  }

  if (isEditMode && (editor.isError || !editor.initialValues)) {
    return (
      <PageSectionLayout className="factory-audit-page">
        {header}
        <CardEmpty
          title="Template unavailable"
          description={
            editor.loadErrorMessage ??
            "This template could not be found or is no longer available."
          }
          Icon={FileWarning}
        />
        <div className="mt-3 flex justify-center gap-2">
          <Button
            text="Start a new template"
            variant="outline"
            onClick={goToCreate}
          />
          <Button
            text="Retry"
            variant="brand"
            onClick={() => void editor.refetch()}
          />
        </div>
      </PageSectionLayout>
    );
  }

  return (
    <PageSectionLayout className="factory-audit-page">
      {header}
      <AuditTemplateBuilder
        // Remount if the route switches between templates.
        key={templateId ?? "new"}
        // Factory checklists are sectioned: Section → Checkpoint,
        // with a fixed 0-4 rubric, a per-checkpoint weight and a
        // per-section pass threshold.
        layout="sections"
        scoreMode="fixed0to4"
        detailFields={FACTORY_TEMPLATE_DETAIL_FIELDS}
        parameterFields={FACTORY_TEMPLATE_PARAMETER_FIELDS}
        initialValues={editor.initialValues}
        namePlaceholder="e.g. Forging Process Audit — FY 2026-27"
        // No reference-image upload for Factory — not confirmed as
        // part of this module's model (see AuditTemplateBuilder).
        isSaving={editor.isSaving}
        isPublishing={editor.isPublishing}
        lastSavedLabel={editor.lastSavedLabel}
        onCancel={goToListing}
        onSaveDraft={editor.saveDraft}
        onPublish={async (values, applyServerErrors) => {
          const isPublished = await editor.publish(values, applyServerErrors);
          if (isPublished) goToListing();
        }}
        mapServerErrors={mapServerErrorsToFormErrors}
      />
    </PageSectionLayout>
  );
}
