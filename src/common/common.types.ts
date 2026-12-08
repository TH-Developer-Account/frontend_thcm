export const USERS_URL = "/users";

export type UserApiResponse = {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone_number?: string;
  userType?: string | null;
};
export type User = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  designation?: string;
  department?: string;
  manager?: string;
  profilePictureUrl?: string;
  fullName?: string;
  userType?: string | null;
};
export interface AuthUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  role?: "ADMIN" | "DEALER" | "EMPLOYEE" | undefined;
  profile_image?: string;
  designation?: string;
  department?: string;
  // ⚠️ Never populated by GET/PATCH /users/me (see user.controller.ts's
  // CURRENT_USER_SELECT/formatCurrentUser) — a user can hold MORE THAN
  // ONE zone (User.zones is many-to-many), so there is no singular zone
  // to put here. Kept only because removing it needs a wider check for
  // other readers; new code should read `zones`/`zoneIds` below instead.
  zone?: string;
  designationId?: string | null;
  zones?: string[];
  // ✅ NEW — ids alongside the existing display-name `zones` array, same
  // pairing formatUser already returns for the admin user list
  // (user.controller.ts). Needed to match a user's own zones against
  // BudgetMaster/region master rows by id rather than by name string.
  zoneIds?: string[];
  branch?: string | null;
  // ✅ NEW — the legacy free-text Vertical name (User.vertical), now
  // selected by GET /users/me too. Matched by name (not verticalId),
  // since verticalId is still null for most existing users — see
  // schema.prisma's User.verticalId comment.
  vertical?: string;
  userType?: string | null;
}
