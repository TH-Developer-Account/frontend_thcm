import type { User } from "../../user-profile/types/profile.types";
import {
  parseCoordinate,
  type BPAddressCardFormValues,
  type BPOrganizationInfoFormValues,
  type CoordinateAxis,
} from "../utils/businessPartner.schema";
import {
  formatDateOnlyAPI,
  parseDateOnly,
  toPrismaDateTime,
} from "../../../../utils/format";
import type {
  ApiEnvelope,
  BPAddressFormState,
  BPAddressViewModel,
  BPBranchViewModel,
  BPContactViewModel,
  BusinessPartner,
  BusinessPartnerAddress,
  BusinessPartnerAddressPayload,
  BusinessPartnerBranch,
  BusinessPartnerContact,
  BusinessPartnerDetail,
  BusinessPartnerListingParams,
  BusinessPartnerListItem,
  BusinessPartnerViewModel,
  UpdateBusinessPartnerPeoplePayload,
  BusinessPartnerFormState,
  CreateBusinessPartnerPayload,
  UpdateBusinessPartnerPayload,
  BPPeopleSelection,
  BPPersonViewModel,
  BPUserRow,
  BPUserViewModel,
  NormalizedBusinessPartnerListingParams,
} from "./bp.types";

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

/**
 * Form date-only string -> ISO DateTime Prisma accepts ("2026-09-01T00:00:00.000Z").
 * Accepts YYYY-MM-DD and DD-MM-YYYY; empty/invalid -> null.
 */
const toApiDateTime = (value?: string | null): string | null => {
  const date = parseDateOnly(value?.trim());
  return date ? toPrismaDateTime(formatDateOnlyAPI(date)) : null;
};

export const mapBusinessPartnerListItem = (
  item: BusinessPartnerListItem,
): BusinessPartner => ({
  id: item.id,
  bpShortName: item.bpShortName ?? "",
  internalId: item.internalId ?? item.bpId ?? item.s4Id ?? "",
  externalId: item.externalId ?? item.vendorId ?? "",
  organizationName: item.organizationName ?? item.bpName ?? "",
  region: item.region ?? "",
  mainContact: item.mainContact ?? "",
  address: item.address ?? "",
  joinedOn: item.joinedOn ?? null,
  officeType: item.officeType,
  bpType: item.bpType,
  gst: item.gst ?? "",
  status: item.status ?? (item.isActive ? "Active" : "Inactive"),
  isFactoryVendor: item.isFactoryVendor ?? false,
  supplierId: item.supplierProfile?.id ?? null,
});

export const getPrimaryContact = (partner?: BusinessPartnerDetail) => {
  const contacts = partner?.contacts ?? [];
  return (
    contacts.find((contact) => Boolean(contact.isMainContact)) ?? contacts[0]
  );
};
export const getContactName = (contact?: Record<string, unknown>): string =>
  text(contact?.name) ||
  [text(contact?.firstName), text(contact?.lastName)].filter(Boolean).join(" ");
export const getContactPhone = (contact?: Record<string, unknown>): string =>
  text(contact?.mobileNumber) || text(contact?.mobile) || text(contact?.phone);
export const getAddressText = (address?: Record<string, unknown>): string =>
  [
    address?.address,
    address?.addressLine1,
    address?.addressLine2,
    address?.city,
    address?.state,
    address?.country,
    address?.postalCode ?? address?.pinCode,
  ]
    .map(text)
    .filter(Boolean)
    .join(", ");

export const mapContact = (
  contact: BusinessPartnerContact,
): BPContactViewModel => ({
  id: contact.id,
  userId: contact.userId ?? null,
  businessPartnerId: contact.businessPartnerId,

  name: text(contact.name) || "Unnamed contact",
  email: text(contact.email),
  phoneNumber: text(contact.phoneNumber),
  panNumber: text(contact.panNumber),
  keyInformation: text(contact.keyInformation),

  role: contact.isOwner
    ? "Owner"
    : contact.isMainContact
      ? "Main Contact"
      : "Contact",

  isOwner: contact.isOwner,
  isMainContact: contact.isMainContact,
  isDefault: contact.isDefault,
});

/** Maps the API's `contacts` array into BPContactViewModel[]. */
export const mapContacts = (
  contacts: BusinessPartnerContact[] | undefined,
): BPContactViewModel[] => (contacts ?? []).map(mapContact);

/** Maps a single "person" record — a linked user selection, distinct
 * from a contact (no phone/PAN/isOwner on people). */
export const mapPerson = (person: BPPeopleSelection): BPPersonViewModel => ({
  userId: person.userId,
  name: text(person.name) || "Unnamed person",
  email: text(person.email),
  isOwner: person.isOwner,
  isMainContact: person.isMainContact,
  isDefault: person.isDefault,
  phoneNumber: person.phoneNumber,
  panNumber: person.panNumber,
  id: person.id,
  role: person.role,
  businessPartnerId: person.businessPartnerId,
});

/** Maps the API's `people` array into BPPersonViewModel[]. */
export const mapPeople = (
  people: BPPeopleSelection[] | undefined,
): BPPersonViewModel[] => (people ?? []).map(mapPerson);

/** Maps a raw GET /users row (see BPUserRow) into the BP Users tab's
 * view model. Used only by businessPartnerApi.getUsers. */
export const mapBPUser = (row: BPUserRow): BPUserViewModel => ({
  id: row.id,
  name:
    [text(row.first_name), text(row.last_name)].filter(Boolean).join(" ") ||
    "Unnamed user",
  email: text(row.email),
  phoneNumber: text(row.phone_number),
  role: text(row.role) || text(row.designation),
  department: text(row.department),
  isDefaultContact: Boolean(row.isDefaultContact),
  isActive: row.is_active !== false,
});

export const mapBranch = (
  branch: BusinessPartnerBranch,
): BPBranchViewModel => ({
  id: branch.id,
  name: text(branch.bpName) || "Unnamed branch",
  status: branch.isActive ? "Active" : "Inactive",
});

export const mapBusinessPartnerView = (
  partner: BusinessPartnerDetail,
): BusinessPartnerViewModel => {
  const addresses = (partner.addresses ?? []).map(mapAddress);
  const contacts = mapContacts(partner.contacts);
  const people = mapPeople(partner.people);
  const branches = (partner.branches ?? []).map(mapBranch);
  const primaryAddress =
    addresses.find((address) => address.isDefault) ?? addresses[0] ?? null;
  const primaryContact =
    contacts.find((contact) => contact.isMainContact) ?? contacts[0] ?? null;

  return {
    partner,
    primaryAddress,
    primaryContact,
    addresses,
    contacts,
    people,
    mainContacts: contacts.filter((contact) => contact.isMainContact),
    branches,
    contact: {
      name: text(partner.legalTradeName) || partner.bpName,
      email: primaryContact?.email || primaryAddress?.email || "",
      mobileNumber: primaryContact?.phoneNumber || "",
      phone: primaryAddress?.phoneNumber || "",
      fax: "",
      status: partner.isActive ? "Active" : "Inactive",
      mainContactPerson: primaryContact?.name || "",
      mainContactNumber: primaryContact?.phoneNumber || "",
      state: primaryAddress?.state || "",
      city: primaryAddress?.city || "",
      country: primaryAddress?.country || "",
    },
    organization: {
      orgName: text(partner.legalTradeName) || partner.bpName,
      joinedOn: text(partner.joinedOn),
      branches: String(branches.length),
      gstNo: text(partner.gst),
      panNo: text(partner.panNumber),
      registrationNo: text(partner.c4cId) || text(partner.bydId),
      bpCode: text(partner.vendorCode) || text(partner.internalId),
      zone: primaryAddress?.zone || partner.officeType.replaceAll("_", " "),
      segment: text(partner.entityType),
      category: partner.bpType,
      partnerType: partner.bpType,
      status: partner.isActive ? "Active" : "Inactive",
      website: primaryAddress?.website || "",
    },
  };
};

export const unwrapData = <T>(value: T | ApiEnvelope<T>): T => {
  if (typeof value === "object" && value !== null && "data" in value) {
    return value.data;
  }

  return value;
};

export const normalizeListingParams = (
  params: BusinessPartnerListingParams = {},
): NormalizedBusinessPartnerListingParams => ({
  search: params.search?.trim() ?? "",
  status: params.status ?? [],
  zone: params.zone ?? [],
  bpType: params.bpType ?? [],
  officeType: params.officeType ?? [],
  isKeyAccount: params.isKeyAccount,
  pageIndex: Math.max(params.pageIndex ?? 1, 1),
  pageSize: Math.max(params.pageSize ?? 20, 1),
});

// People mapping

export const mapAddBusinessPartnerContactPayload = (
  user: User,
): UpdateBusinessPartnerPeoplePayload => [
  {
    userId: user.id,
    isMainContact: false,
    isDefault: false,
  },
];

export const mapPeopleToPayload = (
  people: BPPeopleSelection[],
  mainContactUserId?: string,
  defaultContactUserId?: string,
): UpdateBusinessPartnerPeoplePayload =>
  people.map((person) => ({
    userId: person.userId,
    isMainContact: mainContactUserId
      ? person.userId === mainContactUserId
      : person.isMainContact,
    isDefault: defaultContactUserId
      ? person.userId === defaultContactUserId
      : person.isDefault,
  }));

// Address mapping

export const formatAddressType = (value: string): string =>
  value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

export const mapAddress = (
  address: BusinessPartnerAddress,
): BPAddressViewModel => {
  // const addressType = address.addressType ?? "HEAD_OFFICE";

  return {
    id: address.id,
    businessPartnerId: address.businessPartnerId,

    label: address.isDefault ? "Default Address" : "",
    // : formatAddressType(addressType),

    // addressType,
    address: text(address.address),

    city: text(address.city),
    state: text(address.state),
    country: text(address.country),
    pincode: text(address.pincode),
    region: text(address.region),
    zone: text(address.zone),
    branch: text(address.branch),

    latitude: address.latitude || null,
    longitude: address.longitude || null,

    email: text(address.email),
    phoneNumber: text(address.phoneNo),
    website: text(address.website),

    isDefault: address.isDefault,
  };
};

const nullableText = (value: string | undefined | null): string | null =>
  value?.trim() || null;

const toCoordinate = (
  value: string | undefined | null,
  axis: CoordinateAxis,
): number | null => {
  const normalizedValue = value?.trim();
  return normalizedValue ? parseCoordinate(normalizedValue, axis) : null;
};

export const mapAddressToForm = (
  address: BPAddressViewModel,
): BPAddressFormState => ({
  label: address.label,
  // addressType: address.addressType,
  copyFromAddressId: "",

  address: address.address,
  city: address.city,
  state: address.state,
  country: address.country,
  pincode: address.pincode,
  region: address.region,
  zone: address.zone,
  branch: address.branch,

  latitude: address.latitude?.toString() ?? "",
  longitude: address.longitude?.toString() ?? "",

  email: address.email,
  phoneNumber: address.phoneNumber,
  website: address.website,

  isDefault: address.isDefault,
});

export const mapAddressFormToPayload = (
  form: BPAddressFormState,
): BusinessPartnerAddressPayload => {
  // if (!form.addressType) {
  // 	throw new Error("Address type is required");
  // }

  const address = form.address.trim();

  if (!address) {
    throw new Error("Address is required");
  }

  return {
    // addressType: form.addressType,
    address,
    label: nullableText(form.label),
    city: nullableText(form.city),
    state: nullableText(form.state),
    country: nullableText(form.country),
    pincode: nullableText(form.pincode),
    region: nullableText(form.region),
    zone: nullableText(form.zone),
    branch: nullableText(form.branch),

    latitude: toCoordinate(form.latitude, "latitude"),
    longitude: toCoordinate(form.longitude, "longitude"),
    email: nullableText(form.email),
    phoneNo: nullableText(form.phoneNumber),
    website: nullableText(form.website),

    isDefault: form.isDefault,
  };
};

export const cleanText = (value?: string | null): string => value?.trim() ?? "";

export const toNullableNumber = (value?: string | null): number | null => {
  const normalizedValue = cleanText(value);

  if (!normalizedValue) return null;

  const parsedValue = Number(normalizedValue);

  return Number.isFinite(parsedValue) ? parsedValue : null;
};

export const EMPTY_BUSINESS_PARTNER_FORM: BusinessPartnerFormState = {
  internalId: "",
  vendorId: "",
  bpId: "",
  s4Id: "",
  bydId: "",
  c4cId: "",

  bpName: "",
  bpShortName: "",
  legalTradeName: "",

  gst: "",
  panNumber: "",
  vendorCode: "",

  officeType: "",
  bpType: "",
  entityType: "",

  isKeyAccount: false,
  isActive: true,

  joinedOn: "",
  parentId: "",

  mobileNumber: "",
  email: "",
  fax: "",
  telephone: "",
  // mainContactName: "",
  // mainContactNumber: "",
};

export const mapBusinessPartnerToForm = (
  partner: BusinessPartnerDetail,
): BusinessPartnerFormState => ({
  internalId: cleanText(partner.internalId),
  vendorId: cleanText(partner.vendorId),
  bpId: cleanText(partner.bpId),
  s4Id: cleanText(partner.s4Id),
  bydId: cleanText(partner.bydId),
  c4cId: cleanText(partner.c4cId),

  bpName: cleanText(partner.bpName),
  bpShortName: cleanText(partner.bpShortName),
  legalTradeName: cleanText(partner.legalTradeName),

  gst: cleanText(partner.gst),
  panNumber: cleanText(partner.panNumber),
  vendorCode: cleanText(partner.vendorCode),

  officeType: partner.officeType,
  bpType: partner.bpType,
  entityType: partner.entityType ?? "",

  isKeyAccount: partner.isKeyAccount,
  isActive: partner.isActive,

  joinedOn: partner.joinedOn?.slice(0, 10) ?? "",
  parentId: cleanText(partner.parentId),

  mobileNumber: cleanText(partner.mobileNumber),
  email: cleanText(partner.email),
  fax: cleanText(partner.fax),
  telephone: cleanText(partner.telephone),
  // mainContactName: cleanText(partner.mainContactName),
  // mainContactNumber: cleanText(partner.mainContactNumber),
});

// -----------------------------------------------------------------------------
// mapGeneralFormToUpdatePayload / mapOrganizationFormToUpdatePayload /
// mapContactFormToUpdatePayload used to live here, consumed only by the now-
// deleted useBusinessPartnerForm.ts. Superseded by mapGeneralInfoFormToUpdatePayload
// and mapOrganizationInfoFormToUpdatePayload below. mapContactFormToUpdatePayload's
// only caller was an editingSection === "contact" branch that BPTabs never actually
// reached (the Contact tab has always rendered independently of that hook), so it
// was dead code, not a Contact-tab feature being removed here.
// -----------------------------------------------------------------------------

// -----------------------------------------------------------------------------
// Create/Update page cards (RHF + Zod). Values arriving here have already
// passed the Zod schema, so these functions only sanitize and reshape — they
// never validate for the user. The narrowing guards below exist purely for
// TypeScript and are unreachable after a successful schema parse.
// -----------------------------------------------------------------------------

/** trim + uppercase, empty -> null (PAN/GSTIN sanitization rule). */
const nullableUpper = (value: string | undefined | null): string | null =>
  nullableText(value)?.toUpperCase() ?? null;

const assertSelected = <T extends string>(
  value: T | "",
  fieldLabel: string,
): T => {
  if (!value) {
    throw new Error(`${fieldLabel} is required`);
  }

  return value;
};

/**
 * Shared by both the create and update payload mappers below — factoryVendor
 * is only ever sent as a populated { processCategory, code } object when the
 * form's isFactoryVendor checkbox is on; otherwise it's explicitly null so an
 * unchecked box clears any existing Supplier link rather than leaving it
 * untouched. (The Zod schema is responsible for requiring non-empty
 * processCategory/code when isFactoryVendor is true — this mapper only
 * reshapes already-validated values.)
 */
const mapFactoryVendorToPayload = (
  values: BPOrganizationInfoFormValues,
): CreateBusinessPartnerPayload["factoryVendor"] =>
  values.isFactoryVendor
    ? {
        processCategory: values.factoryVendorProcessCategory.trim(),
        code: values.factoryVendorCode.trim(),
      }
    : null;

// -----------------------------------------------------------------------------
// Organization tab (BPTabs) + Create/Edit page — one combined RHF + Zod card
// via bpOrganizationInfoSchema. Used to be split across a "General" card
// (mapGeneralInfoFormToCreatePayload/mapGeneralInfoFormToUpdatePayload/
// mapPartnerToGeneralInfoForm/EMPTY_BP_GENERAL_INFO_FORM, all retired — the
// General tab/card no longer exists) and this "Organization" card. The
// mappers below now cover both.
// -----------------------------------------------------------------------------

export const EMPTY_BP_ORGANIZATION_INFO_FORM: BPOrganizationInfoFormValues = {
  internalId: "",
  bpShortName: "",
  bpName: "",
  bpType: "",
  officeType: "",
  parentId: "",

  legalTradeName: "",
  entityType: "",
  joinedOn: "",
  vendorId: "",
  bpId: "",
  s4Id: "",
  bydId: "",
  c4cId: "",
  vendorCode: "",
  gst: "",
  panNumber: "",
  isKeyAccount: false,
  isActive: true,

  isFactoryVendor: false,
  factoryVendorProcessCategory: "",
  factoryVendorCode: "",
};

export const mapPartnerToOrganizationInfoForm = (
  partner: BusinessPartnerDetail,
): BPOrganizationInfoFormValues => ({
  internalId: cleanText(partner.internalId),
  bpShortName: cleanText(partner.bpShortName),
  bpName: cleanText(partner.bpName),
  bpType: partner.bpType ?? "",
  officeType: partner.officeType ?? "",
  parentId: cleanText(partner.parentId),

  legalTradeName: cleanText(partner.legalTradeName),
  entityType: partner.entityType ?? "",
  joinedOn: partner.joinedOn?.slice(0, 10) ?? "",
  vendorId: cleanText(partner.vendorId),
  bpId: cleanText(partner.bpId),
  s4Id: cleanText(partner.s4Id),
  bydId: cleanText(partner.bydId),
  c4cId: cleanText(partner.c4cId),
  vendorCode: cleanText(partner.vendorCode),
  gst: cleanText(partner.gst).toUpperCase(),
  panNumber: cleanText(partner.panNumber).toUpperCase(),
  isKeyAccount: partner.isKeyAccount,
  isActive: partner.isActive,

  isFactoryVendor: partner.isFactoryVendor,
  factoryVendorProcessCategory: cleanText(
    partner.supplierProfile?.processCategory,
  ),
  factoryVendorCode: cleanText(partner.supplierProfile?.code),
});

/**
 * The merged card (create mode) -> POST /business-partner.
 *
 * Supersedes the old mapGeneralInfoFormToCreatePayload, which hard-coded
 * every identifier/tax/settings field to null/false/true because those
 * fields lived only on the Organization tab, edited after creation. They're
 * now on the same form as bpName/bpType/officeType, so they're sent as
 * entered. internalId is still never sent on create — it's system-assigned,
 * same as before (the field was hidden on the create page previously; it's
 * now shown but has no effect on create).
 */
export const mapOrganizationInfoFormToCreatePayload = (
  values: BPOrganizationInfoFormValues,
): CreateBusinessPartnerPayload => {
  const officeType = assertSelected(values.officeType, "Office type");

  return {
    bpName: values.bpName.trim(),
    bpShortName: nullableText(values.bpShortName),
    officeType,
    bpType: assertSelected(values.bpType, "Business partner type"),
    entityType: values.entityType || null,
    legalTradeName: nullableText(values.legalTradeName),
    joinedOn: toApiDateTime(values.joinedOn),
    isKeyAccount: values.isKeyAccount,
    isActive: values.isActive,
    // Only a branch office has a parent; never send a stale id for a head office.
    parentId:
      officeType === "BRANCH_OFFICE" ? nullableText(values.parentId) : null,

    vendorId: nullableText(values.vendorId),
    bpId: nullableText(values.bpId),
    s4Id: nullableText(values.s4Id),
    bydId: nullableText(values.bydId),
    c4cId: nullableText(values.c4cId),
    gst: nullableUpper(values.gst),
    panNumber: nullableUpper(values.panNumber),
    vendorCode: nullableText(values.vendorCode),

    isFactoryVendor: values.isFactoryVendor,
    factoryVendor: mapFactoryVendorToPayload(values),
  };
};

/**
 * The merged card (update mode) -> PATCH /business-partner/:id.
 *
 * officeType and parentId are intentionally omitted — same as the old
 * mapGeneralFormToUpdatePayload — the card renders them read-only once a BP
 * exists, so there's nothing new to send for them.
 *
 * isKeyAccount/isActive are included — the old mapOrganizationFormToUpdatePayload
 * never sent them even though BPOrganization.tsx rendered both as editable
 * checkboxes (confirmed with Monica: this was a silent-drop bug, now fixed
 * as part of moving the tab onto a real Zod schema).
 */
export const mapOrganizationInfoFormToUpdatePayload = (
  values: BPOrganizationInfoFormValues,
): UpdateBusinessPartnerPayload => {
  const internalId = values.internalId.trim();

  return {
    // RHF carries defaultValues through submission even for fields with
    // no rendered input, so this round-trips the loaded partner's real
    // internalId. Guard kept defensive: never send an empty internalId key.
    ...(internalId ? { internalId } : {}),
    bpShortName: nullableText(values.bpShortName),
    bpName: values.bpName.trim(),
    bpType: assertSelected(values.bpType, "Business partner type"),

    legalTradeName: nullableText(values.legalTradeName),
    entityType: values.entityType || null,
    joinedOn: toApiDateTime(values.joinedOn),
    vendorId: nullableText(values.vendorId),
    bpId: nullableText(values.bpId),
    s4Id: nullableText(values.s4Id),
    bydId: nullableText(values.bydId),
    c4cId: nullableText(values.c4cId),
    vendorCode: nullableText(values.vendorCode),
    gst: nullableUpper(values.gst),
    panNumber: nullableUpper(values.panNumber),
    isKeyAccount: values.isKeyAccount,
    isActive: values.isActive,

    isFactoryVendor: values.isFactoryVendor,
    factoryVendor: mapFactoryVendorToPayload(values),
  };
};

export const createEmptyAddressCardForm = (
  isDefault: boolean,
): BPAddressCardFormValues => ({
  label: "",
  // addressType: "",
  address: "",
  city: "",
  state: "",
  country: "India",
  pincode: "",
  region: "",
  zone: "",
  branch: "",
  latitude: "",
  longitude: "",
  email: "",
  phoneNumber: "",
  website: "",
  isDefault,
});

/**
 * An existing address -> the same RHF-validated shape createEmptyAddressCardForm
 * produces, so useBPAddressCardForm can edit through bpAddressSchema instead of
 * the old unvalidated BPAddressFormState/mapAddressToForm path.
 */
export const mapAddressToAddressCardForm = (
  address: BPAddressViewModel,
): BPAddressCardFormValues => ({
  label: address.label ?? "",
  address: address.address,
  city: address.city ?? "",
  state: address.state ?? "",
  country: address.country ?? "",
  pincode: address.pincode ?? "",
  region: address.region ?? "",
  zone: address.zone ?? "",
  branch: address.branch ?? "",
  latitude: address.latitude?.toString() ?? "",
  longitude: address.longitude?.toString() ?? "",
  email: address.email ?? "",
  phoneNumber: address.phoneNumber ?? "",
  website: address.website ?? "",
  isDefault: address.isDefault,
});

/** Card 3 -> POST /business-partner/:id/addresses. */
export const mapAddressCardFormToPayload = (
  values: BPAddressCardFormValues,
): BusinessPartnerAddressPayload => {
  const phoneDigits = values.phoneNumber.replace(/\D/g, "");

  return {
    // addressType: assertSelected(values.addressType, "Address type"),
    address: values.address.trim(),
    // BusinessPartnerAddress has no `label` column (Prisma: "Unknown
    // argument `label`"). Re-enable once the backend adds it.
    // label: nullableText(values.label),
    city: nullableText(values.city),
    state: nullableText(values.state),
    country: nullableText(values.country),
    pincode: nullableText(values.pincode),
    region: nullableText(values.region),
    zone: nullableText(values.zone),
    branch: nullableText(values.branch),

    latitude: toCoordinate(values.latitude, "latitude"),
    longitude: toCoordinate(values.longitude, "longitude"),

    email: nullableText(values.email)?.toLowerCase() ?? null,
    phoneNo: phoneDigits || null,
    website: nullableText(values.website),

    isDefault: values.isDefault,
  };
};
