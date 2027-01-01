import type {
  CreateUserInput,
  CreateUserPayload,
  UpdateUserInput,
  UpdateUserPayload,
  User,
  UserFormValues,
  UserResponse,
  // UserRoleOption,
  UserStatus,
  UserStatusTab,
} from "./user-management.types";
import type { UserTypeOption } from "./user-management.types";

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Strictly parses a "YYYY-MM-DD" string as a LOCAL calendar date.
 * Returns null for any other shape, and for impossible dates (2026-02-31),
 * so callers never depend on the browser's lenient Date parsing.
 */
export const parseDateOnly = (
  value: string | null | undefined,
): Date | null => {
  if (!value) return null;

  const match = DATE_ONLY_PATTERN.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, monthIndex, day);

  return date.getFullYear() === year &&
    date.getMonth() === monthIndex &&
    date.getDate() === day
    ? date
    : null;
};

/**
 * Formats a picked Date as "YYYY-MM-DD" from its LOCAL parts. Deliberately
 * not toISOString(): in IST that shifts a picked date back by a day.
 */
export const toDateOnlyString = (date: Date | undefined): string => {
  if (!date || Number.isNaN(date.getTime())) return "";

  const pad = (part: number) => String(part).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * Input mask for the mobile field: digits only, max 10. A pasted
 * "+91 98765 43210" (12 digits) or "09876543210" (11 digits) is reduced to
 * the 10-digit number. The actual rule stays in user.schema.ts.
 */
export const normalizeMobileInput = (raw: string): string => {
  const digits = raw.replace(/\D/g, "");

  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);

  return digits.slice(0, 10);
};

export const USER_STATUS_TABS = [
  "All",
  "Active",
  "Inactive",
] as const satisfies readonly UserStatusTab[];

export const USER_TYPE_OPTIONS: UserTypeOption[] = [
  { label: "THCM", value: "THCM" },
  { label: "Dealer", value: "DEALER" },
  { label: "Customer", value: "CUSTOMER" },
];
const getUserResponseStatus = (user: User): UserStatus => {
  if (user.status) return user.status;
  return user.status ? "Active" : "Inactive";
};
export const mapUserToForm = (user: User): UserFormValues => ({
  // Existing URL is rendered from user.avatar; this holds only a new file.
  avatar: null,
  bydId: user.bydId,
  s4Id: user.s4Id,
  tallyId: user.tallyId,
  c4cId: user.c4cId,
  employeeCode: user.employeeCode,
  firstName: user.firstName,
  lastName: user.lastName,
  password: "",
  phoneNumber: user.phoneNumber,
  email: user.email,
  workspaceId: user.workspaceId,
  // designation/division/costCenter are FK ids now — the form only writes
  // the id, the display string (user.designation etc.) is read-only and
  // rendered straight from the User object, not through the form.
  // location is plain free text again (not a master-backed FK) — the
  // form writes and displays the same `location` field.
  location: user.location ?? "",
  address: user.address,
  zoneIds: user.zoneIds ?? [],
  branchId: user.branchId ?? "",
  department: user.department,
  role: user.role,
  designationId: user.designationId ?? "",
  divisionId: user.divisionId ?? "",
  costCenterId: user.costCenterId ?? "",
  vertical: user.vertical,
  // verticalId follows the same "write the id, display string stays
  // read-only" pattern as designationId/divisionId/costCenterId above —
  // see CreateUserForm.tsx's Vertical picker, which now sets this
  // alongside `vertical` from the same selection.
  verticalId: user.verticalId ?? "",
  grade: user.grade ?? "",
  status: getUserResponseStatus(user),
  managerCode1: user.managerCode1,
  managerCode2: user.managerCode2,
  isDefaultContact: user.isDefaultContact,
  userType: user.userType,
  isActive: user.status === "Active",
  joinedOn: user.joinedOn ? user.joinedOn.slice(0, 10) : "",
  businessPartnerId: user.businessPartnerId,
  keyInformation: user.keyInformation ?? "",
});

export const EMPTY_USER_FORM: UserFormValues = {
  avatar: null,
  bydId: "",
  s4Id: "",
  tallyId: "",
  c4cId: "",
  employeeCode: "",
  firstName: "",
  lastName: "",
  password: "",
  phoneNumber: "",
  email: "",
  workspaceId: "",
  location: "",
  address: "",
  zoneIds: [],
  branchId: "",
  department: "",
  role: "",
  designationId: "",
  divisionId: "",
  costCenterId: "",
  vertical: "",
  verticalId: "",
  grade: "",
  status: "",
  managerCode1: "",
  managerCode2: "",
  isDefaultContact: false,
  userType: "Select",
  isActive: true,
  joinedOn: "",
  businessPartnerId: "",
  keyInformation: "",
};

const getUserStatus = (user: UserResponse): UserStatus => {
  if (user.status) return user.status;
  return user.is_active ? "Active" : "Inactive";
};

export const mapUser = (user: UserResponse): User => ({
  id: user.id,
  avatar: user.avatar ?? "",
  bydId: user.bydId ?? "",
  s4Id: user.s4Id ?? "",
  tallyId: user.tallyId ?? "",
  c4cId: user.c4cId ?? "",
  employeeCode: user.employeeCode ?? "",
  firstName: user.first_name ?? "",
  lastName: user.last_name ?? "",
  phoneNumber: user.phone_number ?? "",
  email: user.email ?? "",
  workspaceId: user.workspaceUsers?.[0]?.workspaceId ?? "",
  // branch/designation/division/costCenter: display strings (backend
  // flattens the FK relation's name/code for every read) alongside the raw
  // ids the edit form needs to preselect the right master option. location
  // is plain free text — no companion id, nothing to flatten.
  location: user.location ?? "",
  address: user.address ?? "",
  zones: user.zones ?? [],
  zoneIds: user.zoneIds ?? [],
  branch: user.branch ?? "",
  branchId: user.branchId ?? undefined,
  department: user.department ?? "",
  role: user.role ?? "",
  designation: user.designation ?? "",
  designationId: user.designationId ?? undefined,
  division: user.division ?? "",
  divisionId: user.divisionId ?? undefined,
  costCenter: user.costCenter ?? "",
  costCenterId: user.costCenterId ?? undefined,
  vertical: user.vertical ?? "",
  // verticalId: real FK, no display-string companion of its own — see
  // user-management.types.ts's User.verticalId comment.
  verticalId: user.verticalId ?? undefined,
  grade: user.grade ?? "",
  managerCode1: user.managerCode1 ?? "",
  managerCode2: user.managerCode2 ?? "",
  isDefaultContact: Boolean(user.isDefaultContact),
  isDefaultLogin: Boolean(user.is_default_login),
  userType: user.userType ?? "Select",
  status: getUserStatus(user),
  joinedOn: user.joinedOn ?? "",
  businessPartnerId: user.businessPartnerId ?? undefined,
  businessPartner: user.businessPartner ?? null,
  keyInformation: user.keyInformation ?? undefined,
  // Mutation responses (create/update) don't include appAccess.
  appAccess: user.appAccess ?? [],
  createdAt: user.created_at,
  updatedAt: user.updated_at,
});

export const mapUserFormToCreatePayload = (
  form: CreateUserInput,
): CreateUserPayload => {
  const payload = {
    first_name: form.firstName.trim(),
    last_name: form.lastName.trim(),
    email: form.email.trim().toLowerCase(),
    phone_number: form.phoneNumber.trim(),
    workspaceId: form.workspaceId.trim(),
    employeeCode: form.employeeCode.trim(),
  } as CreateUserPayload;

  const assignText = (
    key: keyof CreateUserPayload,
    value: string | undefined,
  ) => {
    const normalized = value?.trim();
    if (normalized) {
      (payload as Record<string, unknown>)[key] = normalized;
    }
  };

  // Password isn't collected in the form (see the commented-out password
  // field in CreateUserForm) — createUser always assigns DEFAULT_PASSWORD
  // server-side regardless of what's sent. Commented rather than deleted
  // in case a dedicated "set initial password" flow needs this later.
  // assignText("password", form.password);
  assignText("bydId", form.bydId);
  assignText("s4Id", form.s4Id);
  assignText("tallyId", form.tallyId);
  assignText("c4cId", form.c4cId);
  assignText("location", form.location);
  assignText("address", form.address);
  assignText("branchId", form.branchId);
  assignText("department", form.department);
  assignText("role", form.role);
  assignText("designationId", form.designationId);
  assignText("divisionId", form.divisionId);
  assignText("costCenterId", form.costCenterId);
  assignText("vertical", form.vertical);
  // verticalId travels alongside `vertical` — both set together by
  // CreateUserForm.tsx's Vertical picker from the same selection.
  assignText("verticalId", form.verticalId);
  assignText("grade", form.grade); // enable after backend grade support
  assignText("managerCode1", form.managerCode1);
  assignText("managerCode2", form.managerCode2);
  assignText("joinedOn", form.joinedOn);
  assignText("businessPartnerId", form.businessPartnerId);
  assignText("keyInformation", form.keyInformation);

  // zoneIds is an array, not text — assignText's trim()-based logic
  // doesn't apply, so it's assigned directly when non-empty.
  if (form.zoneIds && form.zoneIds.length > 0) {
    payload.zoneIds = form.zoneIds;
  }

  if (form.userType && form.userType !== "Select") {
    payload.userType = form.userType;
  }

  // isActive (the checkbox the form actually collects) is the single
  // source of truth for both flags the backend accepts: the boolean
  // is_active and the textual status. Deriving status here — rather than
  // relying on form.status, which no input in CreateUserForm writes to —
  // keeps the two from ever disagreeing.
  if (form.isActive !== undefined) {
    (payload as Record<string, unknown>).is_active = form.isActive;
    payload.status = form.isActive ? "Active" : "Inactive";
  }

  return payload;
};

// key -> actual Prisma field name (mixed case, not blanket snake_case)
const USER_UPDATE_FIELD_MAP = {
  firstName: "first_name",
  lastName: "last_name",
  password: "password",
  phoneNumber: "phone_number",
  email: "email",
  employeeCode: "employeeCode",
  bydId: "bydId",
  s4Id: "s4Id",
  tallyId: "tallyId",
  c4cId: "c4cId",
  location: "location",
  address: "address",
  zoneIds: "zoneIds",
  branchId: "branchId",
  department: "department",
  role: "role",
  designationId: "designationId",
  divisionId: "divisionId",
  costCenterId: "costCenterId",
  vertical: "vertical",
  verticalId: "verticalId",
  status: "status",
  grade: "grade", // enable after backend grade support
  // isDefaultContact: "isDefaultContact", // enable after backend isDefaultContact support
  managerCode1: "managerCode1",
  managerCode2: "managerCode2",
  userType: "userType",
  isActive: "is_active",
  joinedOn: "joinedOn",
  businessPartnerId: "businessPartnerId",
  keyInformation: "keyInformation",
} as const;

export const mapUserFormToUpdatePayload = (
  form: UpdateUserInput,
): UpdateUserPayload => {
  const payload: Record<string, unknown> = {};

  Object.entries(form).forEach(([key, value]) => {
    if (value === undefined) return;
    if (key === "avatar") return; // binary file is handled by multipart FormData
    if (key === "workspaceId") return; // never sent on update — not an updatable field
    if (key === "password" && String(value).trim().length === 0) return;

    // joinedOn and businessPartnerId are a DateTime column and a
    // relation id respectively — unlike a plain text column, an empty
    // string isn't a valid "leave unchanged" value for either.
    // prisma.user.update() throws on `joinedOn: ""` ("Invalid value for
    // argument joinedOn: premature end of input. Expected ISO-8601
    // DateTime."), and an empty businessPartnerId would try to relate
    // to a nonexistent id. The form now validates both as required
    // before submit, but this guard keeps the mapper itself safe for
    // any other caller.
    if (
      (key === "joinedOn" || key === "businessPartnerId") &&
      typeof value === "string" &&
      value.trim().length === 0
    ) {
      return;
    }

    const apiKey =
      USER_UPDATE_FIELD_MAP[key as keyof typeof USER_UPDATE_FIELD_MAP];
    if (!apiKey) return;

    // zoneIds is an array — pass it through as-is rather than running
    // it through the string-trim branch below.
    if (key === "zoneIds") {
      payload[apiKey] = value;
      return;
    }

    payload[apiKey] =
      typeof value === "string" && key !== "password"
        ? key === "email"
          ? value.trim().toLowerCase()
          : value.trim()
        : value;
  });

  // form.status is a separate field the update form never actually
  // writes to (no input targets it — see CreateUserForm's status
  // checkbox, which only sets isActive), so it can be stale relative to
  // isActive. Re-derive it here whenever isActive is present so the two
  // flags sent to the backend never disagree.
  if (form.isActive !== undefined) {
    payload.status = form.isActive ? "Active" : "Inactive";
  }

  return payload as UpdateUserPayload;
};

export const getUserDisplayName = (user: User): string =>
  [user.firstName, user.lastName].filter(Boolean).join(" ") || "--";
