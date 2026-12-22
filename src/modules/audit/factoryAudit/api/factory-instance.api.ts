// modules/audit/factoryAudit/api/factory-instance.api.ts
//
// "Schedule a factory audit" + dashboard HTTP operations.
//
// scheduleAudit (POST /instances) and listInstances (GET /instances) are
// both confirmed against modules/factory-audit/factoryAudit.services.ts
// (scheduleFactoryAuditInstance, listFactoryAuditInstances) and the API
// table in factory-audit-fe-context.md §10 — path and envelope are not
// guessed for either.
//
// getVendorOptions does NOT call a Factory-specific endpoint — there is
// no "list vendors" endpoint anywhere in this module or the backend
// context doc. It's a thin adapter over the confirmed Business Partner
// list (businessPartnerApi.list, GET /business-partner?isFactoryVendor=true),
// mapped down to FactoryVendorOption by mapBusinessPartnerToVendorOption,
// which also filters out any row with no linked Supplier id.
//
// There is no getAuditorOptions here: the auditor picker goes through the
// confirmed, generic GET /users endpoint (admin/users/useUserSearch,
// wrapped by useFactoryAuditorOptions in useScheduleFactoryAudit.ts)
// rather than a Factory-specific endpoint that was never confirmed to
// exist.

import { ServerAxios } from "../../../../services/ServerAxios";
import { businessPartnerApi } from "../../../admin/business-partners/api/businessPartner.api.ts";
import type { NormalizedBusinessPartnerListingParams } from "../../../admin/business-partners/utils/bp.types.ts";
import { mapBusinessPartnerToVendorOption } from "../utils/factory-vendor.mappers.ts";
import type {
  FactoryAuditInstance,
  FactoryAuditInstanceListItem,
  FactoryVendorOption,
  ScheduleFactoryAuditPayload,
} from "../types/factory-instance.types.ts";
import type {
  FactoryAuditAssignmentChecklistResponse,
  FactoryAuditAssignmentListItemResponse,
  FactoryAuditResponseResponse,
  FactoryEvidenceResponse,
  SaveFactoryCheckpointScorePayload,
  SubmitFactoryAssignmentResult,
  UploadFactoryEvidenceMeta,
} from "../types/factory-execution.types.ts";
import type {
  FactoryAuditCheckpointResultResponse,
  FactoryAuditComparisonRowResponse,
  FactoryAuditInstanceDetailResponse,
  FactoryAuditRoundProgressResponse,
  FlagFactoryAuditCheckpointPayload,
} from "../types/factory-review.types.ts";
// LivePhotoValue is defined in EvidenceCaptureField.tsx, not re-exported
// from audit-execution.types.ts.
import type { LivePhotoValue } from "../../shared/components/EvidenceCaptureField.tsx";

const INSTANCE_BASE_PATH = "/factory-audit/instances";
const ASSIGNMENT_BASE_PATH = "/factory-audit/assignments";

// The vendor dropdown needs "effectively every active Business Partner",
// not a paged slice — Business Partner has no "list all" endpoint
// variant, only the paginated admin-table one. If the Business Partner
// count ever grows past this in practice, this should become a searchable
// async select over businessPartnerApi.list (same pattern
// useFactoryAuditorOptions already uses for auditors) instead of raising
// this number further.
const VENDOR_OPTIONS_PAGE_SIZE = 500;

interface BackendEnvelope<T> {
  success: boolean;
  data: T;
}

export interface FactoryInstanceApi {
  scheduleAudit: (
    payload: ScheduleFactoryAuditPayload,
  ) => Promise<FactoryAuditInstance>;
  listInstances: () => Promise<FactoryAuditInstanceListItem[]>;
  getVendorOptions: () => Promise<FactoryVendorOption[]>;
  // ── Auditor "My Assignments" surface ──
  listMyAssignments: () => Promise<FactoryAuditAssignmentListItemResponse[]>;
  getAssignmentChecklist: (
    assignmentId: string,
  ) => Promise<FactoryAuditAssignmentChecklistResponse>;
  saveCheckpointScores: (
    assignmentId: string,
    scores: SaveFactoryCheckpointScorePayload[],
  ) => Promise<FactoryAuditResponseResponse[]>;
  submitAssignment: (
    assignmentId: string,
  ) => Promise<SubmitFactoryAssignmentResult>;
  uploadEvidence: (
    assignmentId: string,
    checkpointId: string,
    photo: LivePhotoValue,
    meta: UploadFactoryEvidenceMeta,
    onUploadProgress?: (percent: number) => void,
  ) => Promise<FactoryEvidenceResponse>;
  // ── Reviewer surface ──
  getInstance: (
    instanceId: string,
  ) => Promise<FactoryAuditInstanceDetailResponse>;
  getRoundProgress: (
    instanceId: string,
  ) => Promise<FactoryAuditRoundProgressResponse[]>;
  getRoundComparison: (
    instanceId: string,
  ) => Promise<FactoryAuditComparisonRowResponse[]>;
  finalizeRound: (
    instanceId: string,
  ) => Promise<FactoryAuditCheckpointResultResponse[]>;
  flagCheckpoint: (
    instanceId: string,
    checkpointId: string,
    payload: FlagFactoryAuditCheckpointPayload,
  ) => Promise<FactoryAuditCheckpointResultResponse>;
  unflagCheckpoint: (
    instanceId: string,
    checkpointId: string,
  ) => Promise<FactoryAuditCheckpointResultResponse>;
  submitForApproval: (instanceId: string) => Promise<unknown>;
  // GET /pdf/FACTORY_AUDIT/:instanceId/url — generic report-download
  // endpoint (kernel/pdf), not a Factory-specific route. The report PDF is
  // generated once, during submit-for-approval (factoryAudit.services.ts's
  // submitFactoryAuditForApproval calls getOrGeneratePdfUrl before
  // assigning the workflow), so this only ever resolves once that step
  // has run — callers gate on instance.activeWorkflow before calling it.
  getReportUrl: (instanceId: string) => Promise<string>;
}

export const factoryInstanceApi: FactoryInstanceApi = {
  // POST /instances — creates the root INITIAL instance.
  scheduleAudit: async (payload) => {
    const response = await ServerAxios.post<
      BackendEnvelope<FactoryAuditInstance>
    >(INSTANCE_BASE_PATH, payload);
    return response.data.data;
  },

  // GET /instances — list, used by the dashboard. Thin payload by design
  // on the backend (vendor + template only) — see
  // FactoryAuditInstanceListItem's doc comment for what that rules out.
  listInstances: async () => {
    const response =
      await ServerAxios.get<BackendEnvelope<FactoryAuditInstanceListItem[]>>(
        INSTANCE_BASE_PATH,
      );
    return response.data.data;
  },

  getVendorOptions: async () => {
    const params: NormalizedBusinessPartnerListingParams = {
      search: "",
      status: ["Active"],
      zone: [],
      pageIndex: 1,
      pageSize: VENDOR_OPTIONS_PAGE_SIZE,
      isFactoryVendor: true,
    };
    const { rows } = await businessPartnerApi.list(params);
    return rows
      .map(mapBusinessPartnerToVendorOption)
      .filter((option): option is FactoryVendorOption => option !== null);
  },

  // GET /assignments/mine
  listMyAssignments: async () => {
    const response = await ServerAxios.get<
      BackendEnvelope<FactoryAuditAssignmentListItemResponse[]>
    >(`${ASSIGNMENT_BASE_PATH}/mine`);
    return response.data.data;
  },

  // GET /assignments/:assignmentId/checklist
  getAssignmentChecklist: async (assignmentId) => {
    const response = await ServerAxios.get<
      BackendEnvelope<FactoryAuditAssignmentChecklistResponse>
    >(`${ASSIGNMENT_BASE_PATH}/${assignmentId}/checklist`);
    return response.data.data;
  },

  // PATCH /assignments/:assignmentId/scores — accepts an array so one call
  // can save several checkpoints at once, but this module's own UI only
  // ever sends one (see useFactoryAuditAssignments.ts) — a checkpoint is
  // saved the moment its own "Save & Next" is pressed, not batched.
  saveCheckpointScores: async (assignmentId, scores) => {
    const response = await ServerAxios.patch<
      BackendEnvelope<FactoryAuditResponseResponse[]>
    >(`${ASSIGNMENT_BASE_PATH}/${assignmentId}/scores`, { scores });
    return response.data.data;
  },

  // POST /assignments/:assignmentId/submit
  submitAssignment: async (assignmentId) => {
    const response = await ServerAxios.post<
      BackendEnvelope<SubmitFactoryAssignmentResult>
    >(`${ASSIGNMENT_BASE_PATH}/${assignmentId}/submit`);
    return response.data.data;
  },

  // POST /assignments/:assignmentId/checkpoints/:checkpointId/evidence —
  // multipart, field name "photo" (matches this route's multer wiring,
  // upload.single("photo"); Dealer's equivalent route uses "file" instead
  // — the two aren't shared, so the field name isn't either).
  uploadEvidence: async (
    assignmentId,
    checkpointId,
    photo,
    meta,
    onUploadProgress,
  ) => {
    const form = new FormData();
    form.append("photo", photo.file as Blob, photo.name);
    form.append("latitude", String(meta.latitude));
    form.append("longitude", String(meta.longitude));
    if (meta.accuracy_m != null) {
      form.append("accuracy_m", String(meta.accuracy_m));
    }
    form.append("captured_at", meta.captured_at);

    const response = await ServerAxios.post<
      BackendEnvelope<FactoryEvidenceResponse>
    >(
      `${ASSIGNMENT_BASE_PATH}/${assignmentId}/checkpoints/${checkpointId}/evidence`,
      form,
      {
        onUploadProgress: onUploadProgress
          ? (event) => {
              if (!event.total) return;
              onUploadProgress(Math.round((event.loaded / event.total) * 100));
            }
          : undefined,
      },
    );
    return response.data.data;
  },

  // ── Reviewer surface ──
  // All six confirmed directly against factoryAudit.routes.ts's route
  // table ("Reviewer surface" section) — paths and envelope not guessed.

  // GET /instances/:id
  getInstance: async (instanceId) => {
    const response = await ServerAxios.get<
      BackendEnvelope<FactoryAuditInstanceDetailResponse>
    >(`${INSTANCE_BASE_PATH}/${instanceId}`);
    return response.data.data;
  },

  // GET /instances/:id/progress
  getRoundProgress: async (instanceId) => {
    const response = await ServerAxios.get<
      BackendEnvelope<FactoryAuditRoundProgressResponse[]>
    >(`${INSTANCE_BASE_PATH}/${instanceId}/progress`);
    return response.data.data;
  },

  // GET /instances/:id/comparison
  getRoundComparison: async (instanceId) => {
    const response = await ServerAxios.get<
      BackendEnvelope<FactoryAuditComparisonRowResponse[]>
    >(`${INSTANCE_BASE_PATH}/${instanceId}/comparison`);
    return response.data.data;
  },

  // POST /instances/:id/finalize
  finalizeRound: async (instanceId) => {
    const response = await ServerAxios.post<
      BackendEnvelope<FactoryAuditCheckpointResultResponse[]>
    >(`${INSTANCE_BASE_PATH}/${instanceId}/finalize`);
    return response.data.data;
  },

  // PATCH /instances/:id/checkpoints/:checkpointId/flag
  flagCheckpoint: async (instanceId, checkpointId, payload) => {
    const response = await ServerAxios.patch<
      BackendEnvelope<FactoryAuditCheckpointResultResponse>
    >(
      `${INSTANCE_BASE_PATH}/${instanceId}/checkpoints/${checkpointId}/flag`,
      payload,
    );
    return response.data.data;
  },

  // DELETE /instances/:id/checkpoints/:checkpointId/flag
  unflagCheckpoint: async (instanceId, checkpointId) => {
    const response = await ServerAxios.delete<
      BackendEnvelope<FactoryAuditCheckpointResultResponse>
    >(`${INSTANCE_BASE_PATH}/${instanceId}/checkpoints/${checkpointId}/flag`);
    return response.data.data;
  },

  // GET /pdf/FACTORY_AUDIT/:instanceId/url — a different top-level mount
  // (kernel/pdf, not /factory-audit), so this deliberately does not use
  // INSTANCE_BASE_PATH. Envelope is also different from every other call
  // in this file: kernel/pdf/pdf.controller.ts returns a flat
  // { success, url }, not { success, data }.
  getReportUrl: async (instanceId) => {
    const response = await ServerAxios.get<{ success: boolean; url: string }>(
      `/pdf/FACTORY_AUDIT/${instanceId}/url`,
    );
    return response.data.url;
  },

  // POST /instances/:id/submit-for-approval — response shape (workflowInstance
  // + classification) isn't consumed by this pass's UI (the page re-fetches
  // the instance detail, which carries activeWorkflow, after this succeeds),
  // so it's left untyped here rather than guessing a shape nothing reads.
  submitForApproval: async (instanceId) => {
    const response = await ServerAxios.post<BackendEnvelope<unknown>>(
      `${INSTANCE_BASE_PATH}/${instanceId}/submit-for-approval`,
    );
    return response.data.data;
  },
};
