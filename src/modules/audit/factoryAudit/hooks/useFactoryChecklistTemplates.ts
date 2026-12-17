// modules/audit/factoryAudit/hooks/useFactoryChecklistTemplates.ts
//
// Lifecycle mutation(s) for the template listing/view screens, kept apart
// from useFactoryChecklistTemplateEditor.ts's save/publish flow. Mirrors
// Dealer's useDealerChecklistTemplates.ts, but scoped to what Factory's
// backend actually supports: copying a PUBLISHED template into the next
// DRAFT version (POST /templates/:id/new-draft — see factory-template.api.ts's
// createNewDraft). No archive and no delete here — Factory's backend has
// neither (see useFactoryChecklistTemplateEditor.ts's header comment).

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useToast } from "../../../../context/Auth/AuthContext";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { factoryAuditKeys } from "../utils/factory-audit.queries.ts";
import { factoryTemplateApi } from "../api/factory-template.api.ts";
import type { FactoryChecklistTemplate } from "../types/factory-template.types.ts";

/**
 * PUBLISHED (or, in principle, ARCHIVED) → next DRAFT version. The caller
 * navigates to the returned draft's editor. Errors are toasted with the
 * server's own message — unlike Dealer's archive/delete, nothing here
 * runs inside a confirm dialog, so there's no inline error slot to use.
 */
export function useCreateFactoryChecklistTemplateVersion() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (templateId: string) =>
      factoryTemplateApi.createNewDraft(templateId),
    onSuccess: (draft: FactoryChecklistTemplate) => {
      // The draft is a new row; nothing about the published template that
      // produced it changes, but any other cached detail could now be
      // stale (e.g. a sibling draft check), so mark details stale and
      // write the new draft straight into the cache.
      void queryClient.invalidateQueries({
        queryKey: factoryAuditKeys.templateDetails(),
        refetchType: "none",
      });
      queryClient.setQueryData(
        factoryAuditKeys.templateDetail(draft.id),
        draft,
      );
      void queryClient.invalidateQueries({
        queryKey: factoryAuditKeys.templateList(),
      });
      showToast({
        type: "success",
        title: `Draft v${draft.version} created`,
        description: "Make your changes, then publish when ready.",
      });
    },
    onError: (error) =>
      showToast({
        type: "error",
        title: "New version not created",
        description: getAuditActionErrorMessage(error, "template"),
      }),
  });
}
