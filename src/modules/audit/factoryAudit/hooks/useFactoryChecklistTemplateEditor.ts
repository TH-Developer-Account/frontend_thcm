// modules/audit/factoryAudit/hooks/useFactoryChecklistTemplateEditor.ts
//
// Owns loading an existing template and saving it back — mirrors
// useDealerChecklistTemplateEditor's save flow exactly:
//   first save          → POST  /factory-audit/templates          (DRAFT v1)
//   later saves (draft)  → PATCH /factory-audit/templates/:id
//   publish              → save, then POST /templates/:id/publish
//
// Two differences from Dealer, both because Factory's backend doesn't
// support them (confirmed in factoryAudit.services.ts): no optimistic-
// concurrency token (no `expectedUpdatedAt` column on FactoryAuditTemplate)
// and no archive lifecycle (PUBLISHED → ARCHIVED only exists for Dealer).
// Published / draft-via-new-version is otherwise identical.

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "../../../../context/Auth/AuthContext";
import {
  getApiFieldErrors,
  getAuditActionErrorMessage,
  getHttpStatus,
  type ServerFieldError,
} from "../../shared/audit-error.utils.ts";
import type { AuditTemplateBuilderValues } from "../../shared/templates/audit.template.types.ts";
import { factoryAuditKeys } from "../utils/factory-audit.queries.ts";
import { factoryTemplateApi } from "../api/factory-template.api.ts";
import {
  mapBuilderValuesToCreateFactoryTemplatePayload,
  mapBuilderValuesToUpdateFactoryTemplatePayload,
  mapFactoryTemplateToBuilderValues,
} from "../utils/factory-template.mappers.ts";
import type { FactoryChecklistTemplate } from "../types/factory-template.types.ts";

const TEMPLATE_SUBJECT = "template";

/** Detail query. */
export function useFactoryChecklistTemplate(templateId: string | undefined) {
  return useQuery({
    queryKey: factoryAuditKeys.templateDetail(templateId ?? ""),
    queryFn: ({ signal }) =>
      factoryTemplateApi.getTemplate(templateId ?? "", signal),
    enabled: Boolean(templateId),
    staleTime: 60_000,
  });
}

const formatSavedLabel = (): string =>
  `Draft saved at ${new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;

/** "…was updated by another user." → "…was updated by another user" */
const withoutTrailingPunctuation = (message: string): string =>
  message.replace(/[.\s]+$/, "");

export function useFactoryChecklistTemplateEditor(
  templateId: string | undefined,
) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const detailQuery = useFactoryChecklistTemplate(templateId);

  // Template saved during THIS session. A new template gets its id on
  // the first save; later saves must target that id, not create another.
  const [savedTemplate, setSavedTemplate] =
    useState<FactoryChecklistTemplate | null>(null);
  const [savedAtLabel, setSavedAtLabel] = useState<string | null>(null);
  const [isPublishFlow, setIsPublishFlow] = useState(false);
  const currentTemplate = savedTemplate ?? detailQuery.data ?? null;

  // Status of the version this page was OPENED on. Publishing from here
  // flips the cached status to PUBLISHED, which must not turn the page
  // read-only mid-flow, so it is captured once per template.
  const [loaded, setLoaded] = useState<{
    id: string;
    status: FactoryChecklistTemplate["status"];
  } | null>(null);
  if (detailQuery.data && loaded?.id !== detailQuery.data.id) {
    setLoaded({ id: detailQuery.data.id, status: detailQuery.data.status });
  }
  // Bug fix: this page is the same route component across different
  // /:templateId/edit navigations (the router only swaps the param, it
  // doesn't remount), so `loaded` can still hold a PREVIOUS template's
  // snapshot for a few renders after `templateId` changes, before this
  // template's own data has arrived. Requiring `loaded.id === templateId`
  // stops that stale snapshot from making a brand-new DRAFT template look
  // read-only and bouncing the page straight back to the listing.
  const isReadOnlyVersion =
    loaded !== null && loaded.id === templateId && loaded.status !== "DRAFT";

  // Read once by the builder on mount; memoized so client ids stay stable.
  const initialValues = useMemo(
    () =>
      detailQuery.data
        ? mapFactoryTemplateToBuilderValues(detailQuery.data)
        : undefined,
    [detailQuery.data],
  );

  const cacheSavedTemplate = (template: FactoryChecklistTemplate) => {
    setSavedTemplate(template);
    setSavedAtLabel(formatSavedLabel());
    void queryClient.invalidateQueries({
      queryKey: factoryAuditKeys.templateDetails(),
      refetchType: "none",
    });
    queryClient.setQueryData(
      factoryAuditKeys.templateDetail(template.id),
      template,
    );
  };

  const saveMutation = useMutation({
    mutationFn: async (values: AuditTemplateBuilderValues) => {
      if (!currentTemplate) {
        return factoryTemplateApi.createTemplate(
          mapBuilderValuesToCreateFactoryTemplatePayload(values),
        );
      }

      // Safety net: a published template is immutable, so a stale tab
      // starts the next draft and saves onto that instead.
      const target =
        currentTemplate.status === "DRAFT"
          ? currentTemplate
          : await factoryTemplateApi.createNewDraft(currentTemplate.id);

      return factoryTemplateApi.updateTemplate(
        target.id,
        mapBuilderValuesToUpdateFactoryTemplatePayload(values),
      );
    },
    onSuccess: cacheSavedTemplate,
  });

  const publishMutation = useMutation({
    mutationFn: (template: FactoryChecklistTemplate) =>
      factoryTemplateApi.publishTemplate(template.id),
    onSuccess: cacheSavedTemplate,
  });

  const showError = (
    error: unknown,
    title: string,
    applyServerErrors?: (errors: ServerFieldError[]) => void,
  ) => {
    const fieldErrors = getApiFieldErrors(error);
    if (fieldErrors.length > 0) applyServerErrors?.(fieldErrors);

    const message = getAuditActionErrorMessage(error, TEMPLATE_SUBJECT);
    const isConflict = getHttpStatus(error) === 409;
    showToast({
      type: "error",
      title: isConflict ? "Template was changed elsewhere" : title,
      description: isConflict
        ? `${withoutTrailingPunctuation(message)}. Reload the page to get the latest version; edits not saved here will be lost.`
        : message,
    });
  };

  const saveDraft = async (
    values: AuditTemplateBuilderValues,
    applyServerErrors?: (errors: ServerFieldError[]) => void,
  ): Promise<AuditTemplateBuilderValues | null> => {
    if (saveMutation.isPending || publishMutation.isPending) return null;
    try {
      const template = await saveMutation.mutateAsync(values);
      return mapFactoryTemplateToBuilderValues(template);
    } catch (error) {
      showError(error, "Draft not saved", applyServerErrors);
      return null;
    }
  };

  const publish = async (
    values: AuditTemplateBuilderValues,
    applyServerErrors?: (errors: ServerFieldError[]) => void,
  ): Promise<boolean> => {
    if (saveMutation.isPending || publishMutation.isPending) return false;
    setIsPublishFlow(true);
    try {
      const saved = await saveMutation.mutateAsync(values);
      await publishMutation.mutateAsync(saved);
      showToast({
        type: "success",
        title: "Template published",
        description: `"${saved.name}" is now available for new audits.`,
      });
      return true;
    } catch (error) {
      showError(error, "Template not published", applyServerErrors);
      return false;
    } finally {
      setIsPublishFlow(false);
    }
  };

  return {
    template: currentTemplate,
    initialValues,
    /** Opened on a PUBLISHED version — send to a read-only view. */
    isReadOnlyVersion,
    isLoading: Boolean(templateId) && detailQuery.isLoading,
    isError: detailQuery.isError,
    loadErrorMessage: detailQuery.isError
      ? getAuditActionErrorMessage(detailQuery.error, TEMPLATE_SUBJECT)
      : null,
    refetch: detailQuery.refetch,
    isSaving: saveMutation.isPending && !isPublishFlow,
    isPublishing: isPublishFlow,
    lastSavedLabel: savedAtLabel,
    saveDraft,
    publish,
  };
}
