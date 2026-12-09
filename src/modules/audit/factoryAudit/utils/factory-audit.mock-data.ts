// modules/audit/factoryAudit/utils/factory-audit.mock-data.ts
//
// TEMPORARY test fixtures so the Dashboard, Audits Listing and Templates
// Listing pages can be reviewed with populated data before the backend
// has any real instances/templates to point at. Everything here is
// invented — not confirmed against the backend — and exists only so
// useFactoryAuditDashboard.ts / useFactoryTemplateListing.ts have
// something to render while FACTORY_AUDIT_USE_MOCK_DATA is on.
//
// TO REMOVE: flip FACTORY_AUDIT_USE_MOCK_DATA to false once there's real
// data to test against (or delete this file and the two call sites that
// reference it once it's no longer needed at all).

import type { FactoryAuditInstanceListItem } from "../types/factory-instance.types.ts";
import type { FactoryTemplateListItem } from "../types/factory-template.types.ts";

/** Single on/off switch — grep this file's name to find every call site. */
export const FACTORY_AUDIT_USE_MOCK_DATA = true;

export const MOCK_FACTORY_AUDIT_INSTANCES: FactoryAuditInstanceListItem[] = [
  {
    id: "mock-instance-1",
    vendorId: "mock-vendor-1",
    templateId: "mock-template-1",
    evaluationState: "NEW",
    targetPartCategories: ["S", "C"],
    createdAt: "2026-12-01T09:30:00.000Z",
    vendor: {
      name: "Shree Forge Industries",
      code: "SFI-104",
      processCategory: "Forging",
    },
    template: {
      name: "Forging Process Audit",
      processCategory: "Forging",
      version: 2,
    },
  },
  {
    id: "mock-instance-2",
    vendorId: "mock-vendor-2",
    templateId: "mock-template-2",
    evaluationState: "REAUDIT",
    targetPartCategories: ["A"],
    createdAt: "2026-12-03T13:15:00.000Z",
    vendor: {
      name: "Bharat Precision Machining",
      code: "BPM-221",
      processCategory: "Machining",
    },
    template: {
      name: "Machining Process Audit",
      processCategory: "Machining",
      version: 3,
    },
  },
  {
    id: "mock-instance-3",
    vendorId: "mock-vendor-3",
    templateId: "mock-template-1",
    evaluationState: "NEW",
    targetPartCategories: ["GENERAL"],
    createdAt: "2026-12-04T07:45:00.000Z",
    vendor: {
      name: "Shree Forge Industries",
      code: "SFI-104",
      processCategory: "Forging",
    },
    template: {
      name: "Forging Process Audit",
      processCategory: "Forging",
      version: 2,
    },
  },
  {
    id: "mock-instance-4",
    vendorId: "mock-vendor-4",
    templateId: "mock-template-3",
    evaluationState: "NEW",
    targetPartCategories: ["S", "A", "C"],
    createdAt: "2026-12-05T11:00:00.000Z",
    vendor: {
      name: "Vikram Casting Works",
      code: "VCW-318",
      processCategory: "Casting",
    },
    template: {
      name: "Casting Process Audit",
      processCategory: "Casting",
      version: 1,
    },
  },
  {
    id: "mock-instance-5",
    vendorId: "mock-vendor-2",
    templateId: "mock-template-2",
    evaluationState: "REAUDIT",
    targetPartCategories: ["C"],
    createdAt: "2026-12-07T16:20:00.000Z",
    vendor: {
      name: "Bharat Precision Machining",
      code: "BPM-221",
      processCategory: "Machining",
    },
    template: {
      name: "Machining Process Audit",
      processCategory: "Machining",
      version: 3,
    },
  },
  {
    id: "mock-instance-6",
    vendorId: "mock-vendor-5",
    templateId: "mock-template-1",
    evaluationState: "NEW",
    targetPartCategories: ["GENERAL"],
    createdAt: "2026-12-08T10:05:00.000Z",
    vendor: {
      name: "Anand Forge & Co",
      code: "AFC-402",
      processCategory: "Forging",
    },
    template: {
      name: "Forging Process Audit",
      processCategory: "Forging",
      version: 2,
    },
  },
];

export const MOCK_FACTORY_TEMPLATES: FactoryTemplateListItem[] = [
  {
    id: "mock-template-1",
    processCategory: "Forging",
    name: "Forging Process Audit",
    version: 2,
    isActive: true,
    status: "PUBLISHED",
    createdAt: "2026-09-10T08:00:00.000Z",
    updatedAt: "2026-11-20T08:00:00.000Z",
  },
  {
    id: "mock-template-2",
    processCategory: "Machining",
    name: "Machining Process Audit",
    version: 3,
    isActive: true,
    status: "PUBLISHED",
    createdAt: "2026-08-02T08:00:00.000Z",
    updatedAt: "2026-12-01T08:00:00.000Z",
  },
  {
    id: "mock-template-3",
    processCategory: "Casting",
    name: "Casting Process Audit",
    version: 1,
    isActive: false,
    status: "DRAFT",
    createdAt: "2026-12-05T08:00:00.000Z",
    updatedAt: "2026-12-05T08:00:00.000Z",
  },
  {
    id: "mock-template-4",
    processCategory: "Machining",
    name: "Machining Process Audit (next revision)",
    version: 4,
    isActive: false,
    status: "DRAFT",
    createdAt: "2026-12-06T08:00:00.000Z",
    updatedAt: "2026-12-07T09:30:00.000Z",
  },
  {
    id: "mock-template-5",
    processCategory: "Forging",
    name: "Forging Process Audit",
    version: 1,
    isActive: false,
    status: "ARCHIVED",
    createdAt: "2026-05-01T08:00:00.000Z",
    updatedAt: "2026-09-10T08:00:00.000Z",
  },
];
