// modules/audit/factoryAudit/api/factory-template.api.ts
//
// Factory checklist-template HTTP operations. Typed in, typed (domain)
// out — no toasts, navigation or cache updates here; hooks own that.
//
// Base path and envelope confirmed against
// modules/factory-audit/factoryAudit.routes.ts (mounted under the Factory
// Audit router) and .controller.ts (`res.json({ success, data })`, same
// envelope shape ServerAxios/dealer-template.api.ts already assumes).
// listTemplates confirmed against the same controller/service's
// listFactoryAuditTemplates (GET /templates, optional processCategory
// and isActive query filters, plain unpaginated findMany).

import { ServerAxios } from "../../../../services/ServerAxios";
import type {
  CreateFactoryTemplatePayload,
  FactoryChecklistTemplate,
  FactoryTemplateListItem,
  UpdateFactoryTemplatePayload,
} from "../types/factory-template.types.ts";

const TEMPLATE_BASE_PATH = "/factory-audit/templates";

const templatePath = (templateId: string) =>
  `${TEMPLATE_BASE_PATH}/${encodeURIComponent(templateId)}`;

interface BackendEnvelope<T> {
  success: boolean;
  data: T;
}

export interface FactoryTemplateListFilters {
  processCategory?: string;
  isActive?: boolean;
}

export interface FactoryTemplateApi {
  listTemplates: (
    filters?: FactoryTemplateListFilters,
  ) => Promise<FactoryTemplateListItem[]>;
  getTemplate: (
    templateId: string,
    signal?: AbortSignal,
  ) => Promise<FactoryChecklistTemplate>;
  createTemplate: (
    payload: CreateFactoryTemplatePayload,
  ) => Promise<FactoryChecklistTemplate>;
  updateTemplate: (
    templateId: string,
    payload: UpdateFactoryTemplatePayload,
  ) => Promise<FactoryChecklistTemplate>;
  /** Copies a PUBLISHED template into the next DRAFT version. */
  createNewDraft: (templateId: string) => Promise<FactoryChecklistTemplate>;
  publishTemplate: (templateId: string) => Promise<FactoryChecklistTemplate>;
}

export const factoryTemplateApi: FactoryTemplateApi = {
  listTemplates: async (filters) => {
    const response = await ServerAxios.get<
      BackendEnvelope<FactoryTemplateListItem[]>
    >(TEMPLATE_BASE_PATH, {
      params: {
        processCategory: filters?.processCategory,
        isActive: filters?.isActive,
      },
    });
    return response.data.data;
  },

  getTemplate: async (templateId, signal) => {
    const response = await ServerAxios.get<
      BackendEnvelope<FactoryChecklistTemplate>
    >(templatePath(templateId), { signal });
    return response.data.data;
  },

  // POST /templates — creates DRAFT v1.
  createTemplate: async (payload) => {
    const response = await ServerAxios.post<
      BackendEnvelope<FactoryChecklistTemplate>
    >(TEMPLATE_BASE_PATH, payload);
    return response.data.data;
  },

  // PATCH /templates/:id — DRAFT only; the backend rejects anything else.
  updateTemplate: async (templateId, payload) => {
    const response = await ServerAxios.patch<
      BackendEnvelope<FactoryChecklistTemplate>
    >(templatePath(templateId), payload);
    return response.data.data;
  },

  createNewDraft: async (templateId) => {
    const response = await ServerAxios.post<
      BackendEnvelope<FactoryChecklistTemplate>
    >(`${templatePath(templateId)}/new-draft`);
    return response.data.data;
  },

  publishTemplate: async (templateId) => {
    const response = await ServerAxios.post<
      BackendEnvelope<FactoryChecklistTemplate>
    >(`${templatePath(templateId)}/publish`);
    return response.data.data;
  },
};
