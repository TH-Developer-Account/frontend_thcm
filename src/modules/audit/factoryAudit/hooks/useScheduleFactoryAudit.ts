// modules/audit/factoryAudit/hooks/useScheduleFactoryAudit.ts
//
// Data + mutation for the Schedule Audit screen.
//
// scheduleAudit is confirmed (POST /factory-audit/instances — see
// factory-instance.api.ts). useFactoryVendorOptions now runs against a
// confirmed endpoint too — it's a Business Partner list
// (businessPartnerApi.list, GET /business-partner), not a guessed
// Factory-specific "vendors" endpoint. See FactoryVendorOption's doc
// comment in ../types/factory-instance.types.ts for the one thing this
// still leaves open: Business Partner and the Supplier model
// FactoryAuditInstance.vendorId references are distinct, with no
// confirmed link between them.
//
// useFactoryAuditorOptions IS confirmed: it's a thin adapter over
// admin/users' useUserSearch (GET /users, the same hook the Assign Users
// picker uses), mapping the generic User shape down to the narrow
// FactoryAuditorOption Factory Audit actually needs. Factory Audit depends
// only on {id, name} here, never on admin/users' full User type.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "../../../../context/Auth/AuthContext";
import { useUserSearch } from "../../../admin/users/useUserSearch";
import { getUserDisplayName } from "../../../admin/users/user-management.utils";
import { getAuditActionErrorMessage } from "../../shared/audit-error.utils.ts";
import { factoryAuditKeys } from "../utils/factory-audit.queries.ts";
import { factoryInstanceApi } from "../api/factory-instance.api.ts";
import type {
  FactoryAuditorOption,
  ScheduleFactoryAuditPayload,
} from "../types/factory-instance.types.ts";

const SCHEDULE_SUBJECT = "audit";

export function useFactoryVendorOptions() {
  return useQuery({
    queryKey: factoryAuditKeys.vendorOptions(),
    queryFn: () => factoryInstanceApi.getVendorOptions(),
    staleTime: 5 * 60_000,
  });
}

/**
 * Searched auditor options for the assignment picker. `search` drives the
 * same debounced GET /users query the Assign Users picker uses elsewhere
 * in the app — this isn't a preloaded static list, so the caller is
 * expected to re-call this with fresh input as the admin types.
 */
export function useFactoryAuditorOptions(search: string) {
  const usersQuery = useUserSearch(search);

  const data: FactoryAuditorOption[] | undefined = usersQuery.data?.map(
    (user) => ({ id: user.id, name: getUserDisplayName(user) }),
  );

  return {
    data,
    isLoading: usersQuery.isLoading,
    isFetching: usersQuery.isFetching,
  };
}

export function useScheduleFactoryAudit() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const scheduleMutation = useMutation({
    mutationFn: (payload: ScheduleFactoryAuditPayload) =>
      factoryInstanceApi.scheduleAudit(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: factoryAuditKeys.instances(),
      });
    },
  });

  const scheduleAudit = async (
    payload: ScheduleFactoryAuditPayload,
  ): Promise<boolean> => {
    if (scheduleMutation.isPending) return false;
    try {
      await scheduleMutation.mutateAsync(payload);
      showToast({
        type: "success",
        title: "Audit scheduled",
        description: "The assigned auditors can now see it in their queue.",
      });
      return true;
    } catch (error) {
      showToast({
        type: "error",
        title: "Audit not scheduled",
        description: getAuditActionErrorMessage(error, SCHEDULE_SUBJECT),
      });
      return false;
    }
  };

  return {
    isScheduling: scheduleMutation.isPending,
    scheduleAudit,
  };
}
