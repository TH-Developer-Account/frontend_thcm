import React from "react";
import { useNavigate } from "react-router-dom";

import { useToast } from "../../../../../context/Auth/AuthContext";

import { clearStoredEpcInfo, getStoredEpcInfo } from "../../utils/localstorage";

import { validateEpcForm, type EpcFormErrors } from "./epc.schema";
import { buildEpcCreatePayload, buildEpcUpdatePayload } from "./epc.payload";
import { mapEpcDetailToFormValues } from "./epc.mapper";
import { buildEpcNoFromValues } from "./epcNumber";

import type {
  EpcCreatePayload,
  EpcDetailResponse,
  EpcFormValues,
} from "../../types/epc.types";
import {
  useCreateEpcMutation,
  useUpdateEpcMutation,
} from "../../queries/epc.queries";
import { useAuth } from "../../../../../context/Auth/useAuth"; // adjust if useAuth lives elsewhere
import { findOption, getOptionCode } from "./epc.utils";
import { getZoneCodeForBranch } from "./epc.zonemap";

export type EpcFormMode = "create" | "edit";
export type EpcSaveStatus = "DRAFT" | "SUBMITTED";

// ✅ CHANGED — "vertical" added. Region/Branch/Department were already
// profile-locked; Vertical never was, which (combined with user.vertical
// never having been selected by GET /users/me — see user.controller.ts's
// CURRENT_USER_SELECT) is why it never got prefilled on create.
/** Fields that were filled from the logged-in user's profile (shown read-only). */
export type ProfileLocked = Partial<
  Record<"region" | "branch" | "department" | "vertical", boolean>
>;

type MasterOption = {
  value: string;
  label: string;
  code?: string;
  [key: string]: unknown;
};

type EpcMasters = {
  regions?: MasterOption[];
  branches?: MasterOption[];
  // Division replaced Department as EPC's org-unit master. The form field
  // itself is still named/keyed "department" (see EpcFormFields.tsx and
  // EpcFormValues["department"]) — only the master list backing it moved
  // from the removed `departments` key to `divisions`.
  divisions?: MasterOption[];
  vertical?: MasterOption[];
  eventNames?: MasterOption[];
  budgetMasters?: MasterOption[];
};

/**
 * Zone (region option `value`) a branch belongs to. Same rule as
 * EpcFormFields: a region id supplied by the API wins, otherwise the
 * code-based map in epc.zonemap.ts. Null when the branch isn't mapped.
 */
const resolveBranchRegionId = (
  branch: MasterOption,
  regions: MasterOption[] = [],
): string | null => {
  const direct =
    branch.regionId ??
    branch.region_id ??
    branch.zoneId ??
    branch.zone_id ??
    (typeof branch.region === "string" ? branch.region : undefined);

  if (direct) return findOption(regions, String(direct))?.value ?? null;

  const zoneCode = getZoneCodeForBranch(getOptionCode(branch));
  if (!zoneCode) return null;

  return regions.find((r) => getOptionCode(r) === zoneCode)?.value ?? null;
};

// ─────────────────────────────────────────────────────────────────────────────
// resolveUserRegionOptions  ✅ NEW
//
// The region master options belonging to the signed-in user's OWN zones —
// a user can be assigned more than one (User.zones is many-to-many; see
// schema.prisma), so this always returns the full matching set, not a
// single best guess.
//
// Matches by id first (user.zoneIds, from GET /users/me — see
// user.controller.ts's formatCurrentUser) and falls back to matching by
// display name (user.zones) only if zoneIds isn't present, for a user
// object fetched before that field existed (stale cache, old session).
// ─────────────────────────────────────────────────────────────────────────────
const resolveUserRegionOptions = (
  regions: MasterOption[],
  zoneIds: string[] | undefined,
  zoneNames: string[] | undefined,
): MasterOption[] => {
  if (zoneIds?.length) {
    const byId = new Set(zoneIds);
    return regions.filter((region) => byId.has(region.value));
  }
  if (zoneNames?.length) {
    const byName = new Set(zoneNames);
    return regions.filter((region) => byName.has(String(region.label)));
  }
  return [];
};

export type UseEpcFormProps = {
  mode?: EpcFormMode;
  epcId?: string | null;
  initialData?: EpcDetailResponse | null;
  masters?: EpcMasters;
  onSuccess?: (data?: any) => Promise<void> | void;
};

type UseEpcFormResult = {
  values: EpcFormValues;
  errors: EpcFormErrors;
  loading: boolean;
  isEditMode: boolean;
  profileLocked: ProfileLocked;
  // ✅ NEW — set only while the signed-in user has MORE THAN ONE zone (see
  // resolveUserRegionOptions above); EpcFormFields should then restrict the
  // Zone dropdown to just these options instead of every master region, so
  // the user picks among their own zones rather than the full company list.
  // undefined otherwise (single zone, no zone, or edit/view), meaning "no
  // restriction — use the full master list".
  regionOptions?: MasterOption[];
  handleChange: (name: keyof EpcFormValues, value: string) => void;
  handleSave: (status: EpcSaveStatus) => Promise<void>;
  handleReset: () => void;
};

export const initialEpcValues: EpcFormValues = {
  epfNo: "",
  poDocumentRefNo: "",

  department: "",
  region: "",
  branch: "",
  budget_master_id: "",
  budgetDescription: "",
  vertical: "",

  event_scale: 0,
  event_name: "",
  event_description: "",
  event_from_date: "",
  event_to_date: "",
  location: "",
  locationMeta: {
    pincode: "",
    officeName: "",
    district: "",
    stateName: "",
    latitude: null,
    longitude: null,
  },
  event_objective: "",

  status: "DRAFT",
  proposal_number: "",
};

const toEpcFormValues = (data?: EpcDetailResponse | null): EpcFormValues => ({
  ...initialEpcValues,
  ...mapEpcDetailToFormValues(data),
});

const shouldRegenerateEpcNo = (
  mode: EpcFormMode,
  name: keyof EpcFormValues,
) => {
  if (mode === "edit") return false;

  return (
    name === "department" ||
    name === "region" ||
    name === "branch" ||
    name === "vertical"
  );
};
const LOCKED_EDIT_FIELDS: readonly (keyof EpcFormValues)[] = [
  "department",
  "region",
  "branch",
  "vertical",
];
export function useEpcForm({
  mode = "create",
  epcId: propEpcId,
  initialData,
  masters,
  onSuccess,
}: UseEpcFormProps = {}): UseEpcFormResult {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user } = useAuth();
  const prefilledRef = React.useRef(false);

  const createEpcMutation = useCreateEpcMutation();
  const updateEpcMutation = useUpdateEpcMutation();

  const storedInfo = React.useMemo(() => getStoredEpcInfo(), []);

  const epcId =
    mode === "edit"
      ? (propEpcId ?? storedInfo?.epcId ?? null)
      : (propEpcId ?? null);

  const isEditMode = mode === "edit" || Boolean(epcId);

  const initialValues = React.useMemo(() => {
    if (initialData) {
      return toEpcFormValues(initialData);
    }

    return initialEpcValues;
  }, [initialData]);

  const [values, setValues] = React.useState<EpcFormValues>(initialValues);
  const [errors, setErrors] = React.useState<EpcFormErrors>({});

  const loading = createEpcMutation.isPending || updateEpcMutation.isPending;

  const [profileLocked, setProfileLocked] = React.useState<ProfileLocked>({});
  // ✅ NEW — see UseEpcFormResult.regionOptions above.
  const [regionOptions, setRegionOptions] = React.useState<
    MasterOption[] | undefined
  >(undefined);

  // Create mode only: fill Department, Zone, Branch and Vertical from the
  // logged-in user, once. A field that was filled this way is locked
  // (read-only); a field the profile couldn't supply, or that the user has
  // more than one of (zone), stays an editable dropdown.
  React.useEffect(() => {
    if (mode !== "create" || isEditMode || prefilledRef.current) return;

    // "Loaded" means non-empty, not merely defined: while the masters query
    // is in flight the lists can be [] (truthy), and the profile can be a
    // partial object. Marking the prefill as done on that first pass is why
    // the fields stayed empty until a refresh.
    const regions = masters?.regions;
    const branches = masters?.branches;
    const divisions = masters?.divisions;
    const verticals = masters?.vertical;

    // ✅ CHANGED — verticals added. Without this, if the verticals master
    // list happened to load a tick after regions/branches/divisions, the
    // effect could still pass readiness, latch prefilledRef, and never
    // retry — leaving Vertical permanently unprefilled for that session.
    const mastersReady = Boolean(
      regions?.length &&
      branches?.length &&
      divisions?.length &&
      verticals?.length,
    );
    // ✅ CHANGED — was `user.zone` (singular), a field GET /users/me has
    // never returned (a user can hold several zones — User.zones is
    // many-to-many; see schema.prisma). `zones`/`zoneIds` are the real
    // fields (see user.controller.ts's formatCurrentUser).
    const profileReady = Boolean(
      user && (user.department || user.branch || user.zones?.length),
    );

    if (!mastersReady || !profileReady || !regions || !branches || !divisions)
      return;

    prefilledRef.current = true; // real data is in: run once, even if nothing matches

    const department = findOption(divisions, user!.department);
    const branch = findOption(branches, user!.branch);

    // ✅ CHANGED — a user can have more than one zone. userRegions is every
    // region matching the user's own zones (resolveUserRegionOptions
    // above), not a single best guess.
    const userRegions = resolveUserRegionOptions(
      regions,
      user!.zoneIds,
      user!.zones,
    );

    // A branch decides its zone (the form keeps the two consistent);
    // otherwise fall back to the user's own zone, but ONLY when that's
    // unambiguous (exactly one). With 2+ zones the field is left open so
    // the user picks which of their own zones this EPC is for — see
    // regionOptions below, which restricts the dropdown to just userRegions
    // rather than the full master list.
    const branchZoneId = branch ? resolveBranchRegionId(branch, regions) : null;
    const singleUserZoneId =
      userRegions.length === 1 ? userRegions[0].value : null;
    const zoneId = branchZoneId ?? singleUserZoneId ?? "";
    // ✅ FIX — this used to be `Boolean(branchZoneId || ...)`, which locked
    // the field whenever the user's own branch resolved to ANY zone —
    // true for almost every user, since a branch always belongs to
    // exactly one zone. That branch-zone fact says nothing about whether
    // the USER is restricted to that one zone; it isn't, for anyone with
    // 2+ zones (User.zones many-to-many) — which is exactly the case this
    // was supposed to leave open. Lock only when the user themself has at
    // most one zone to begin with; a branch-derived zone is still used to
    // prefill the value either way (see `zoneId` above), just without
    // locking the field when there's more than one to choose from.
    const shouldLockRegion = userRegions.length <= 1 && Boolean(zoneId);

    // ✅ NEW — match the user's legacy free-text vertical name against the
    // vertical master by label (findOption checks value/code/label — see
    // epc.utils.ts), the same way branch/division are matched by name.
    const vertical = verticals ? findOption(verticals, user!.vertical) : null;

    setProfileLocked({
      department: Boolean(department),
      region: shouldLockRegion,
      // ✅ FIX — was `Boolean(branch)` alone, which locked Branch to the
      // user's own profile branch even when Zone was left editable (2+
      // zones). Branch is zone-scoped (EpcFormFields.tsx's
      // filteredBranches) — once the user can change Zone, they must also
      // be able to change Branch, or picking a different zone clears
      // Branch to "" with no way to fill it back in (a locked field
      // renders read-only, not as a dropdown). So Branch locks only when
      // Zone also locks — i.e. the single-zone case, where both are fixed
      // together and never need to change.
      branch: Boolean(branch) && shouldLockRegion,
      vertical: Boolean(vertical),
    });
    setRegionOptions(userRegions.length > 1 ? userRegions : undefined);

    if (!department && !branch && !zoneId && !vertical) return;

    setValues((prev) => {
      const next: EpcFormValues = { ...prev };
      if (!prev.department && department) next.department = department.value;
      if (!prev.region && zoneId) next.region = zoneId;
      if (!prev.branch && branch) next.branch = branch.value;
      if (!prev.vertical && vertical) next.vertical = vertical.value;

      if (
        next.department !== prev.department ||
        next.region !== prev.region ||
        next.branch !== prev.branch ||
        next.vertical !== prev.vertical
      ) {
        const epcNo = buildEpcNoFromValues(next, masters);
        next.epfNo = epcNo;
        next.proposal_number = epcNo;
      }
      return next;
    });
  }, [mode, isEditMode, user, masters]);

  const handleChange = React.useCallback(
    (name: keyof EpcFormValues, value: string) => {
      if (isEditMode && LOCKED_EDIT_FIELDS.includes(name)) {
        return;
      }

      setValues((prev) => {
        const nextValues: EpcFormValues = {
          ...prev,
          [name]: value,
        };

        if (shouldRegenerateEpcNo(mode, name)) {
          const generatedEpcNo = buildEpcNoFromValues(nextValues, masters);

          nextValues.epfNo = generatedEpcNo;
          nextValues.proposal_number = generatedEpcNo;
        }

        return nextValues;
      });

      setErrors((prev) => {
        if (!prev[name]) return prev;

        return {
          ...prev,
          [name]: undefined,
        };
      });
    },
    [isEditMode, mode, masters],
  );

  const handleReset = React.useCallback(() => {
    setValues(initialValues);
    setErrors({});
  }, [initialValues]);

  const handleSave = React.useCallback(
    async (status: EpcSaveStatus) => {
      try {
        const generatedEpcNo =
          values.proposal_number ||
          values.epfNo ||
          buildEpcNoFromValues(values, masters);

        const nextValues: EpcFormValues = {
          ...values,
          status,
          proposal_number: generatedEpcNo,
          epfNo: generatedEpcNo,
        };

        const validationErrors = validateEpcForm(nextValues);

        if (Object.keys(validationErrors).length > 0) {
          setErrors(validationErrors);

          showToast({
            type: "error",
            title: "Validation Error",
            description: "Please fill all required EPC fields.",
          });

          return;
        }

        if (!nextValues.proposal_number) {
          showToast({
            type: "error",
            title: "EPC No missing",
            description:
              "Please select Department, Zone, Branch, and Vertical to generate EPC No.",
          });

          return;
        }

        let savedData: any;

        if (isEditMode && epcId) {
          const payload = buildEpcUpdatePayload(nextValues);

          savedData = await updateEpcMutation.mutateAsync({
            epcId,
            payload,
          });

          showToast({
            type: "success",
            title: "Success",
            description: "EPC updated successfully.",
          });
        } else {
          const payload: EpcCreatePayload = buildEpcCreatePayload(nextValues);

          savedData = await createEpcMutation.mutateAsync(payload);

          clearStoredEpcInfo();

          showToast({
            type: "success",
            title: "Success",
            description: "EPC created successfully.",
          });
        }

        if (onSuccess) {
          await onSuccess(savedData);
          return;
        }

        const savedEpcId =
          savedData?.id ??
          savedData?.eventProposal?.id ??
          savedData?.epcId ??
          savedData?.epc?.id ??
          epcId;

        if (savedEpcId) {
          navigate(`/marketing/activity-planner/${savedEpcId}`);
        } else {
          navigate("/marketing/activity-planner/listing");
        }
      } catch (error: any) {
        console.error("EPC save failed:", error);

        showToast({
          type: "error",
          title: "Error",
          description:
            error?.response?.data?.message ||
            error?.message ||
            "Failed to save EPC.",
        });
      }
    },
    [
      values,
      masters,
      isEditMode,
      epcId,
      updateEpcMutation,
      createEpcMutation,
      showToast,
      onSuccess,
      navigate,
    ],
  );

  return {
    values,
    errors,
    loading,
    isEditMode,
    profileLocked,
    regionOptions,
    handleChange,
    handleSave,
    handleReset,
  };
}
