export const MACHINE_STATUSES = ["healthy", "stale", "never_reported"] as const;
export type MachineStatus = (typeof MACHINE_STATUSES)[number];

export type BusinessPartnerOfficeType =
  | "HEAD_OFFICE"
  | "BRANCH_OFFICE"
  | "PLANT";

type SelectOption<T extends string> = {
  label: string;
  value: T;
};

export const BUSINESS_PARTNER_TYPE_OPTIONS: SelectOption<BusinessPartnerType>[] =
  [
    { label: "Dealer", value: "DEALER" },
    { label: "Customer", value: "CUSTOMER" },
    { label: "TATA-Hitachi", value: "TATA-Hitachi" },
    { label: "Plant", value: "PLANT" },
    { label: "TCS", value: "TCS" },
  ];
export const OFFICE_TYPE_OPTIONS: SelectOption<BusinessPartnerOfficeType>[] = [
  { label: "Head Office", value: "HEAD_OFFICE" },
  { label: "Branch Office", value: "BRANCH_OFFICE" },
  { label: "Plant", value: "PLANT" },
];

export const BUSINESS_PARTNER_STATUS_OPTIONS: SelectOption<BusinessPartnerStatus>[] =
  [
    { label: "Active", value: "Active" },
    { label: "Inactive", value: "Inactive" },
  ];

export const ENTITY_TYPE_OPTIONS: SelectOption<BusinessPartnerEntityType>[] = [
  { label: "Company", value: "COMPANY" },
  { label: "Partnership", value: "PARTNERSHIP" },
  { label: "Proprietorship", value: "PROPRIETORSHIP" },
  { label: "Individual", value: "INDIVIDUAL" },
  { label: "Other", value: "OTHER" },
];
export type BusinessPartnerStatus = "Active" | "Inactive";
export type BusinessPartnerType =
  | "DEALER"
  | "CUSTOMER"
  | "TATA-Hitachi"
  | "PLANT"
  | "TCS";

export type BusinessPartnerEntityType =
  | "COMPANY"
  | "PARTNERSHIP"
  | "PROPRIETORSHIP"
  | "INDIVIDUAL"
  | "OTHER";

// -----------------------------------------------------------------------------
// Section-level permissions
// -----------------------------------------------------------------------------

export type BPGeneralPermissions = {
  canUpdateGeneral: boolean;
};

export type BPOrganizationPermissions = {
  canUpdateOrganization: boolean;
};

export type BPContactPermissions = {
  canUpdateContact: boolean;
};

export type BPAddressPermissions = {
  canCreateAddress: boolean;
  canUpdateAddress: boolean;
  canDeleteAddress: boolean;
  canSetDefaultAddress: boolean;
};

export type BPBranchPermissions = {
  canCreateBranch: boolean;
};

export type BPPeoplePermissions = {
  canAddPeople: boolean;
  canSetMainContact: boolean;
  canRemovePeople: boolean;
};

export type BusinessPartnerPermissions = {
  canCreateBusinessPartner: boolean;
  canUpdateBusinessPartner: boolean;
  canDeleteBusinessPartner: boolean;

  general: BPGeneralPermissions;
  organization: BPOrganizationPermissions;
  contact: BPContactPermissions;
  address: BPAddressPermissions;
  branches: BPBranchPermissions;
  people: BPPeoplePermissions;
};

export const DEFAULT_BUSINESS_PARTNER_PERMISSIONS: BusinessPartnerPermissions =
  {
    canCreateBusinessPartner: true,
    canUpdateBusinessPartner: true,
    canDeleteBusinessPartner: true,

    general: {
      canUpdateGeneral: true,
    },

    organization: {
      canUpdateOrganization: true,
    },

    contact: {
      canUpdateContact: true,
    },

    address: {
      canCreateAddress: true,
      canUpdateAddress: true,
      canDeleteAddress: true,
      canSetDefaultAddress: true,
    },

    branches: {
      canCreateBranch: true,
    },

    people: {
      canAddPeople: true,
      canSetMainContact: true,
      canRemovePeople: true,
    },
  };

export type BusinessPartnerAddressType =
  | "HEAD_OFFICE"
  | "BRANCH_OFFICE"
  | "PLANT"
  | "BILLING_ADDRESS"
  | "SHIPPING_ADDRESS"
  | "WAREHOUSE";

export type BusinessPartnerAddress = {
  id: string;
  businessPartnerId: string;
  label?: string | null;

  /*
   * Keep nullable temporarily if older API rows do not yet
   * return addressType. Once the backend always supplies it,
   * this can become BusinessPartnerAddressType.
   */
  // addressType: BusinessPartnerAddressType | null;

  address: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  pincode?: string | null;
  region?: string | null;
  zone: string | null;
  branch: string | null;

  latitude?: number | null;
  longitude?: number | null;

  email?: string | null;
  phoneNo?: string | null;
  website?: string | null;

  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BPContactData = {
  name?: string;
  email?: string;
  mobile_number?: string;
  phone?: string;
  fax?: string;
  status?: string;
  mainContactPerson?: string;
  mainContactNumber?: string;
  state?: string;
  city?: string;
  country?: string;
};

export type InfoField = {
  label: string;
  value?: string;
  isLink?: boolean;
  tab?: string;
};

export type BPOrganizationData = {
  orgName?: string;
  joinedOn?: string;
  branches?: string;
  gstNo?: string;
  panNo?: string;
  bpCode?: string;
  zone?: string;
  segment?: string;
  category?: string;
  partnerType?: string;
  registrationNo?: string;
  website?: string;
  status?: string;
};

export type BusinessPartnerBranch = {
  id: string;
  bpName: string;
  isActive: boolean;
};

export type BusinessPartnerParent = {
  id: string;
  bpName: string;
  officeType: BusinessPartnerOfficeType;
};

export type BusinessPartnerDetail = {
  id: string;
  internalId: string;
  vendorId: string | null;
  bpId: string | null;
  s4Id: string | null;
  bydId: string | null;
  c4cId: string | null;

  bpName: string;
  bpShortName: string | null;
  isKeyAccount: boolean;

  gst: string | null;
  panNumber: string | null;
  legalTradeName: string | null;

  officeType: BusinessPartnerOfficeType;
  bpType: BusinessPartnerType;
  entityType: BusinessPartnerEntityType | null;
  vendorCode: string | null;

  isActive: boolean;
  joinedOn: string | null;
  parentId: string | null;

  createdAt: string;
  updatedAt: string;

  // Contact Information
  mobileNumber: string | null;
  email: string | null;
  fax: string | null;
  telephone: string | null;
  // mainContactName: string | null;
  // mainContactNumber: string | null;

  parent: BusinessPartnerParent | null;
  branches: BusinessPartnerBranch[];
  addresses: BusinessPartnerAddress[];
  contacts: BusinessPartnerContact[];
  people: BPPeopleSelection[];

  isFactoryVendor: boolean;
  /** The linked Supplier row (Factory Audit's vendor master), present
   * only when isFactoryVendor is true. Null while untagged. Named to
   * match the Prisma relation (businessPartner.services.ts's
   * getBusinessPartnerById includes it as `supplierProfile`, so that's
   * the JSON key the API actually returns — not renamed in transit). */
  supplierProfile: BusinessPartnerFactoryVendorInfo | null;
};

/** The Supplier fields a Business Partner's "Factory Vendor" tagging
 * exposes — just enough to display/edit, not the full Supplier record
 * (classification band etc. is Factory Audit's own concern). */
export type BusinessPartnerFactoryVendorInfo = {
  id: string;
  processCategory: string;
  code: string;
  isActive: boolean;
};

export type BusinessPartner = {
  id: string;
  internalId: string;
  externalId: string;
  organizationName: string;
  bpShortName?: string;
  region: string;
  mainContact: string;
  address: string;
  joinedOn: string | null;
  officeType: BusinessPartnerOfficeType;
  bpType: string;
  gst: string;
  status: BusinessPartnerStatus;

  isFactoryVendor: boolean;
  /** The linked Supplier's id — what a Factory Audit vendorId must
   * actually resolve to (see factory-vendor.mappers.ts). Null when this
   * partner isn't tagged as a Factory Vendor, or the link is somehow
   * missing. */
  supplierId: string | null;
};

export interface BusinessPartnerListingParams {
  search?: string;
  status?: string[];
  zone?: string[];
  bpType?: string[];
  officeType?: string[];
  isKeyAccount?: boolean;
  isFactoryVendor?: boolean;
  pageIndex?: number;
  pageSize?: number;
}

export interface NormalizedBusinessPartnerListingParams {
  search: string;
  status: string[];
  zone: string[];
  bpType: string[];
  officeType: string[];
  isKeyAccount?: boolean;
  isFactoryVendor?: boolean;
  pageIndex: number;
  pageSize: number;
}
export type BPListingFilters = {
  status: string[]; // BusinessPartnerStatus values ("Active" | "Inactive")
  bpType: string[];
  officeType: string[];
  isKeyAccount: boolean;
};

export const EMPTY_BP_LISTING_FILTERS: BPListingFilters = {
  status: [],
  bpType: [],
  officeType: [],
  isKeyAccount: false,
};

export interface BusinessPartnerListingResult {
  rows: BusinessPartner[];
  totalCount: number;
  pageIndex: number;
  pageSize: number;
  totalPages: number;
}

export interface BusinessPartnerListApiResponse {
  success?: boolean;

  data?: BusinessPartnerListItem[];
  rows?: BusinessPartnerListItem[];

  total?: number;
  totalCount?: number;

  page?: number;
  page_index?: number;

  limit?: number;
  page_size?: number;

  totalPages?: number;
  total_pages?: number;
}

export type ApiEnvelope<T> = {
  data: T;
};

export type BusinessPartnerListItem = {
  id: string;
  bpName: string;
  bpShortName?: string | null;
  officeType: BusinessPartnerDetail["officeType"];
  bpType: string;
  gst?: string | null;
  isActive: boolean;
  internalId?: string | null;
  externalId?: string | null;
  organizationName?: string | null;
  region?: string | null;
  mainContact?: string | null;
  address?: string | null;
  joinedOn?: string | null;
  status?: BusinessPartnerStatus;
  bpId?: string | null;
  s4Id?: string | null;
  vendorId?: string | null;
  isFactoryVendor?: boolean;
  /** Nested shape straight off GET /business-partner's select — see
   * businessPartner.services.ts's listBusinessPartners. */
  supplierProfile?: { id: string } | null;
};

export type BPAddressViewModel = {
  id: string;
  businessPartnerId: string;

  label: string;
  // addressType: BusinessPartnerAddressType;
  address: string;

  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  region?: string;
  zone?: string;
  branch?: string;

  latitude?: number | null;
  longitude?: number | null;

  email?: string;
  phoneNumber?: string;
  website?: string;

  isDefault: boolean;
};

export type BPBranchViewModel = {
  id: string;
  name: string;
  status: BusinessPartnerStatus;
};

export type BusinessPartnerViewModel = {
  partner: BusinessPartnerDetail;

  primaryAddress: BPAddressViewModel | null;
  primaryContact: BPContactViewModel | null;

  addresses: BPAddressViewModel[];
  contacts: BPContactViewModel[];
  people: BPPersonViewModel[];
  mainContacts: BPContactViewModel[];
  branches: BPBranchViewModel[];

  contact: {
    name: string;
    email: string;
    mobileNumber: string;
    phone: string;
    fax: string;
    status: string;
    mainContactPerson: string;
    mainContactNumber: string;
    state: string;
    city: string;
    country: string;
  };

  organization: {
    orgName: string;
    joinedOn: string;
    branches: string;
    gstNo: string;
    panNo: string;
    registrationNo: string;
    bpCode: string;
    zone: string;
    segment: string;
    category: string;
    partnerType: string;
    status: string;
    website: string;
  };
};

export type BPAddressFormState = {
  label: string;
  // addressType: BusinessPartnerAddressType | "";

  /*
   * UI-only field. Do not include it in the API payload.
   */
  copyFromAddressId: string;

  address: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  region?: string;
  zone?: string;
  branch?: string;

  latitude?: string;
  longitude?: string;

  email?: string;
  phoneNumber?: string;
  website?: string;

  isDefault: boolean;
};

export type BusinessPartnerAddressPayload = {
  // addressType: BusinessPartnerAddressType;
  address: string;
  label?: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pincode: string | null;
  region: string | null;
  zone: string | null;
  branch: string | null;

  latitude: number | null;
  longitude: number | null;

  email: string | null;
  phoneNo: string | null;
  website: string | null;

  isDefault: boolean;
};

// BP People / Contact Types

export type BusinessPartnerPersonPayload = {
  userId: string;
  isMainContact: boolean;
  isDefault: boolean;
};

export type BPPeopleSelection = {
  userId: string;
  name: string;
  email: string;
  isOwner: boolean;
  isMainContact: boolean;
  isDefault: boolean;
  id?: string;
  businessPartnerId: string;
  phoneNumber?: string;
  panNumber?: string;

  role?: "Owner" | "Main Contact" | "Contact";
};

/**
 * View-model for a "person" record (linked user, no phone/PAN/isOwner —
 * that's contact-specific data). Distinct from BPContactViewModel.
 */
export type BPPersonViewModel = {
  userId: string;
  name: string;
  email: string;
  isOwner: boolean;
  isMainContact: boolean;
  isDefault: boolean;
  id?: string;
  businessPartnerId: string;
  phoneNumber?: string;
  panNumber?: string;

  role?: "Owner" | "Main Contact" | "Contact";
};

export type UpdateBusinessPartnerPeoplePayload = BusinessPartnerPersonPayload[];

// BP Users tab — read-only listing of Users scoped to a business partner
// (GET /users?businessPartnerId=...), plus one action: set default user
// (PATCH /users/:id { isDefaultContact: true }). Deliberately minimal —
// this is not the same thing as BPPersonViewModel/BPContactViewModel
// above, which come from the business-partner "people"/"contacts"
// resources, not the Users module.

/** Raw row shape as returned by GET /users (see UserResponse in the
 * user-management module) — only the fields this tab actually reads. */
export type BPUserRow = {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone_number?: string | null;
  role?: string | null;
  department?: string | null;
  designation?: string | null;
  isDefaultContact?: boolean | null;
  is_active?: boolean | null;
};

export type BPUserViewModel = {
  id: string;
  name: string;
  email: string;
  phoneNumber: string;
  role: string;
  department: string;
  isDefaultContact: boolean;
  isActive: boolean;
};

export type BusinessPartnerContact = {
  id: string;
  businessPartnerId: string;
  userId: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  panNumber: string | null;

  isOwner: boolean;
  isMainContact: boolean;
  isDefault: boolean;

  /** Free-text note about this contact — see schema.prisma's
   * BusinessPartnerContact.keyInformation. Shown truncated (with the
   * full text on hover) in the Contacts table. */
  keyInformation: string | null;

  createdAt: string;
  updatedAt: string;
};

export type BPContactViewModel = {
  id: string;
  userId?: string;
  businessPartnerId: string;

  name: string;
  email: string;
  phoneNumber: string;
  panNumber: string;
  keyInformation?: string;

  role: "Owner" | "Main Contact" | "Contact";

  isOwner: boolean;
  isMainContact: boolean;
  isDefault: boolean;
};

export type BPContactFormState = {
  name: string;
  userId?: string;
  phoneNumber: string;
  email: string;
  panNumber: string;
  isMainContact: boolean;
  isDefault?: boolean;
  keyInformation?: string;
};
export type BPContactPayload = {
  name: string;
  userId?: string | null;
  phoneNumber: string | null;
  email: string | null;
  panNumber: string | null;
  isMainContact: boolean;
  isDefault?: boolean;
  keyInformation?: string | null;
};

export type UpdateBPContactPayload = Partial<BPContactPayload>;

export type BusinessPartnerGeneralInfoFormState = {
  internalId?: string;
  vendorId?: string;
  bpId?: string;
  s4Id?: string;
  bydId?: string;
  c4cId?: string;
  bpName: string;
  bpShortName: string;
  officeType: BusinessPartnerOfficeType | "";
  bpType: BusinessPartnerType | "";
  isKeyAccount: boolean;
  isActive: boolean;
  parentId: string;
};

export type BusinessPartnerOrganizationInfoFormState = {
  legalTradeName: string;
  gst: string;
  panNumber: string;
  vendorCode: string;
  entityType: BusinessPartnerEntityType | "";
  joinedOn: string;
};

export type RemoveBusinessPartnerContactVariables = {
  businessPartnerId: string;
  contactId: string;
};

export type BusinessPartnerFormState = {
  internalId: string;
  vendorId: string;
  bpId: string;
  s4Id: string;
  bydId: string;
  c4cId: string;

  bpName: string;
  bpShortName: string;
  legalTradeName: string;

  gst: string;
  panNumber: string;
  vendorCode: string;

  officeType: BusinessPartnerOfficeType | "";
  bpType: BusinessPartnerType | "";
  entityType: BusinessPartnerEntityType | "";

  isKeyAccount: boolean;
  isActive: boolean;

  joinedOn: string;
  parentId: string;

  // Contact Information
  mobileNumber: string;
  email: string;
  fax: string;
  telephone: string;
  // mainContactName: string;
  // mainContactNumber: string;
};

export type CreateBusinessPartnerPayload = {
  internalId?: string;
  vendorId: string | null;
  bpId: string | null;
  s4Id: string | null;
  bydId: string | null;
  c4cId: string | null;

  bpName: string;
  bpShortName: string | null;
  legalTradeName: string | null;

  gst: string | null;
  panNumber: string | null;
  vendorCode: string | null;

  officeType: BusinessPartnerOfficeType;
  bpType: BusinessPartnerType;
  entityType: BusinessPartnerEntityType | null;

  isKeyAccount: boolean;
  isActive: boolean;

  joinedOn: string | null;

  parentId?: string | null;

  mobileNumber?: string | null;
  email?: string | null;
  fax?: string | null;
  telephone?: string | null;

  isFactoryVendor: boolean;
  /** Required by the backend only when isFactoryVendor is true — see
   * provisionSupplierForVendor in businessPartner.services.ts. */
  factoryVendor: { processCategory: string; code: string } | null;
};

export type UpdateBusinessPartnerPayload =
  Partial<CreateBusinessPartnerPayload>;

// -----------------------------------------------------------------------------
// BP Dashboard — Machines tab
//
// GET /business-partner/:id/machines. machineSerialNumber is Machine's
// primary key (Machine.customerId === BusinessPartner.id is how the
// backend resolves "machines for this BP" — see
// businessPartnerDashboard.service.ts).
// -----------------------------------------------------------------------------

export type BPMachine = {
  machineSerialNumber: string;
  modelName: string | null;
  plant: string | null;
  siteLocation: string | null;
  mcStatus: string | null;
  /** Derived healthy/stale/never_reported classification — same rule the
   * Machine Telemetry module's directory/detail/BP-analytics endpoints
   * use (see machine-telemetry/types/machineTelemetry.types.ts). Distinct
   * from mcStatus above, which is an unrelated, free-text BP-level
   * machine-control status already on Machine. */
  status: MachineStatus;
  /** Latest cumulative hour-meter reading (MachineTelemetry.hmr), from
   * whichever telemetry row `status` was itself derived from. Null only
   * when the machine has never reported (same case as status ===
   * "never_reported"). */
  hmr: number | null;
  /** Machine.warrantyEnd — a plain master-data field, independent of
   * telemetry/status. Null when no warranty end date is on file. */
  warrantyEnd: string | null;
  /** Same lastReportedAt (falling back to syncedAt) status is derived
   * from — surfaced so the listing can show it next to Health without a
   * second lookup. Null only when never_reported. */
  lastReportedAt: string | null;

  /** MachineTelemetry.pincode (resolved from the same latest telemetry
   * row hmr/status/lastReportedAt already come from — see
   * modules/machine-telemetry/utils/pincodeResolver.ts on the backend).
   * Null whenever that row's lat/long fell outside every pincode
   * boundary, or the machine has never reported.
   *
   * ASSUMPTION — UNVERIFIED: the backend handler behind this endpoint
   * is not present in this project's synced files, so this field is
   * typed here on request but not yet confirmed to actually be selected
   * and returned by that handler. Confirm/wire it there before relying
   * on this column showing real data. */
  pincode: string | null;
  /** Machine.serviceDealerDesc — plain master-data field from the
   * Equipment OData sync (see modules/machine-equipment/
   * machineEquipment.types.ts), independent of telemetry.
   * Same backend-wiring caveat as pincode above. */
  serviceDealerDesc: string | null;
  /** Machine.warrantyStart — plain master-data field, independent of
   * telemetry/status. Same backend-wiring caveat as pincode above. */
  warrantyStart: string | null;
  /** Machine.warrantyText — free-text warranty description from the
   * Equipment OData sync. Same backend-wiring caveat as pincode above. */
  warrantyText: string | null;
};

// -----------------------------------------------------------------------------
// BP Dashboard — Activities tab (Mobility GetActivities)
//
// GET /business-partner/:id/activities?fromDate=&toDate=&pageNumber=&pageSize=.
// `resolvable: false` means the BP has no s4Id on file, so Mobility's
// BPCode can't be resolved — distinct from a resolved-but-empty result.
// -----------------------------------------------------------------------------

export type BPActivity = {
  activityId: number;
  activityTypeName: string;
  activityStatusName: string;
  plannedDateTime: string;
  accountName: string;
  contactName: string;
  contactNo: string;
  remarks: string;
  createdOn: string;
  assignedUserName: string;
  closingDateTime: string;
};

export type BPActivitiesParams = {
  fromDate: string; // yyyy-MM-dd
  toDate: string; // yyyy-MM-dd
  pageNumber: number;
  pageSize: number;
};

export type BPActivitiesResult = {
  resolvable: boolean;
  rows: BPActivity[];
  totalCount: number;
};

export type BPMachinesParams = {
  pageNumber: number;
  pageSize: number;
};

export type BPMachinesResult = {
  rows: BPMachine[];
  totalCount: number;
};
