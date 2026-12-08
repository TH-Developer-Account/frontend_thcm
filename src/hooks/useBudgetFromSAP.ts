import { useMutation, useQueryClient } from "@tanstack/react-query";

import { syncBudgetFromSapApi } from "../modules/admin/Masters/masters.api";
import { MASTER_DATA_QUERY_KEY } from "../modules/admin/Masters/masterData.api";

/**
 * Pulls one Budget Master's current figures from SAP, then refetches the
 * shared dropdown cache — same reasoning as useSaveMaster: that cache has
 * staleTime Infinity and refetchOnMount false, so a plain invalidate
 * wouldn't show the newly-pulled sap*Amount values until something forces
 * a refetch.
 */
export const useSyncBudgetFromSap = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (budgetMasterId: string) =>
      syncBudgetFromSapApi(budgetMasterId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: MASTER_DATA_QUERY_KEY,
        refetchType: "all",
      }),
  });
};
