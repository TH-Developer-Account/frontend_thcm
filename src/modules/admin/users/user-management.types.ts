export type UserType = "Select" | "THCM" | "DEALER" | "CUSTOMER" | "TCS";
// | "VENDOR";

export type GradeOption = {
  label: string;
  value: string;
};

export type UserStatus = "Active" | "Inactive" | "Blocked";

// Only what the server can filter on: User stores is_active, not "Blocked".
export type UserStatusTab = "All" | "Active" | "Inactive";

export type UserTypeOption = {
  label: string;
  value: Exclude<UserType, "Select">;
};

// One entry per app the user holds a profile in. The backend only returns
// entries for apps the signed-in admin manages.
export type AppAccess = {
  appKey: string;
  appName: string;
  profileId: string;
  profileName: string;
  assignedAt: string;
};

// Frontend-facing shape, produced by mapUser(). Casing here is just
// frontend convention — doesn't need to match Prisma, mapUser() does that translation.
//
// branch/designation/division/costCenter are display strings (the backend
// flattens the FK relation to its name/code for every read) — the
// matching *Id field alongside each is what the User admin edit form uses
// to preselect the right option. zones/zoneIds follow the same pattern,
// pluralized since a user can hold more than one zone. "location" is
// User's old "region" column — EOR's "Location" (plant/city) data, not the
// same concept as a zone/sales-territory — and is plain free text with no
// *Id companion (not master-backed, unlike the four above).
//
// `vertical` (display string, still the source of truth for every existing
// consumer) and `verticalId` (the new real FK — see schema.prisma's
// User.verticalId) are BOTH present and deliberately not one replacing the
// other — see that field's own schema comment. verticalId has no
// companion display string of its own the way branch/designation/division/
// costCenter do, because `vertical` already plays that role.
export type User = {
  id: string;
  /** Persisted profile-image URL returned by the API. */
  avatar?: string;
  bydId: string;
  s4Id: string;
  tallyId: string;
  c4cId: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string;
  workspaceId: string;
  location: string;
  address: string;
  zones: string[];
  zoneIds: string[];
  branch: string;
  branchId?: string;
  department: string;
  role: string;
  designation: string;
  designationId?: string;
  division: string;
  divisionId?: string;
  costCenter: string;
  costCenterId?: string;
  vertical: string;
  verticalId?: string;
  grade?: string;
  managerCode1: string;
  managerCode2: string;
  isDefaultContact: boolean;
  isDefaultLogin: boolean;
  userType: UserType;
  status: UserStatus;
  joinedOn: string;
  businessPartnerId?: string;
  businessPartner?: {
    id: string;
    bpName: string;
    officeType: string;
  } | null;
  /** Free-text admin note, 500 chars max — see schema.prisma's User.keyInformation. */
  keyInformation?: string;
  appAccess: AppAccess[];
  createdAt?: string;
  updatedAt?: string;
};

// Raw shape as returned by getUsers/getUserById — mirrors their `select`
// exactly. Only first_name/last_name/email/phone_number/is_active/
// created_at/updated_at are snake_case in Prisma; everything else is
// camelCase. Do not blanket-convert this.
export type UserResponse = {
  id: string;
  /** Persisted profile-image URL returned by the API. */
  avatar?: string | null;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  is_active: boolean;
  is_default_login?: boolean | null;
  employeeCode?: string | null;
  bydId?: string | null;
  s4Id?: string | null;
  tallyId?: string | null;
  c4cId?: string | null;
  location?: string | null;
  address?: string | null;
  zones?: string[] | null;
  zoneIds?: string[] | null;
  branch?: string | null;
  branchId?: string | null;
  department?: string | null;
  role?: string | null;
  designation?: string | null;
  designationId?: string | null;
  division?: string | null;
  divisionId?: string | null;
  costCenter?: string | null;
  costCenterId?: string | null;
  vertical?: string | null;
  verticalId?: string | null;
  grade?: string | null;
  managerCode1?: string | null;
  managerCode2?: string | null;
  isDefaultContact?: boolean | null;
  userType?: UserType | null;
  joinedOn?: string | null;
  businessPartnerId?: string | null;
  businessPartner?: {
    id: string;
    bpName: string;
    officeType: string;
  } | null;
  keyInformation?: string | null;
  workspaceUsers?: Array<{
    workspaceId: string;
    isSuperAdmin: boolean;
  }>;
  appAccess?: AppAccess[];
  status?: UserStatus;
  created_at?: string;
  updated_at?: string;
};

export type CreateUserPayload = {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  password?: string;
  workspaceId: string;
  employeeCode: string;
  bydId?: string;
  s4Id?: string;
  tallyId?: string;
  c4cId?: string;
  location?: string;
  address?: string;
  zoneIds?: string[];
  branchId?: string;
  department?: string;
  role?: string;
  designationId?: string;
  divisionId?: string;
  costCenterId?: string;
  vertical?: string;
  verticalId?: string;
  grade?: string;
  status?: UserStatus;
  managerCode1?: string;
  managerCode2?: string;
  isDefaultContact?: boolean;
  userType?: UserType;
  is_active?: boolean;
  joinedOn?: string;
  businessPartnerId?: string;
  keyInformation?: string;
};

export type UpdateUserPayload = Partial<Omit<CreateUserPayload, "workspaceId">>;

export type CreateUserInput = {
  /** Binary image selected through FileUploadField. */
  avatar?: File | null;
  firstName: string;
  lastName: string;
  password?: string;
  phoneNumber: string;
  email: string;
  workspaceId: string;
  employeeCode: string;
  bydId?: string;
  s4Id?: string;
  tallyId?: string;
  c4cId?: string;
  location?: string;
  address?: string;
  zoneIds?: string[];
  branchId?: string;
  department?: string;
  role?: string;
  designationId?: string;
  divisionId?: string;
  costCenterId?: string;
  vertical?: string;
  verticalId?: string;
  grade?: string;
  status?: string;
  managerCode1?: string;
  managerCode2?: string;
  isDefaultContact?: boolean;
  userType?: UserType;
  isActive?: boolean;
  joinedOn?: string;
  businessPartnerId?: string;
  keyInformation?: string;
};

export type UpdateUserInput = Partial<CreateUserInput>;

export type UserFormValues = Required<
  Omit<CreateUserInput, "businessPartnerId">
> & {
  businessPartnerId?: string;
};

export type UserFormField = keyof UserFormValues;

export type UserPageMode = "list" | "create" | "view";

export type UpdateUserVariables = {
  userId: string;
  payload: UpdateUserInput;
};

export type DeleteUserVariables = {
  userId: string;
};

export type UpdateUserStatusVariables = {
  userId: string;
  status: UserStatus;
};

export type UserRoleOption = {
  label: string;
  value: string;
};

export type UserCounts = Record<UserStatusTab, number>;

export type UserListFilters = {
  status?: Exclude<UserStatusTab, "All">;
  userType?: Exclude<UserType, "Select">;
};

export type UserListParams = UserListFilters & {
  search?: string;
  pageIndex?: number;
  pageSize?: number;
};

export type UserListPage = {
  rows: User[];
  totalCount: number;
  // Counts ignore the status filter, so every tab badge stays accurate.
  statusCounts: UserCounts;
};

export type UserRowActionHandler = (user: User) => void;

export type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data: T;
};

export type UserMutationResult = {
  success?: boolean;
  message?: string;
  data?: Partial<UserResponse>;
  user?: UserResponse;
};
