import { ServerAxios } from "../../../services/ServerAxios";

import type { SaveMasterPayload } from "./masters.types";

// Create + update use the existing endpoint; lists come from GET /master-data
// through useMasterData, so there is no list API here.
export const saveMasterApi = async (
  payload: SaveMasterPayload,
): Promise<{ message: string }> => {
  const { data } = await ServerAxios.post<{ message: string }>(
    "/master-data/manage",
    payload,
  );
  return data;
};

// Budget Master only — pulls this budget's current figures from SAP and
// overwrites its sap*Amount columns (see budgetSapSync.service.ts). Takes
// our internal id, not the SAP budget code; the backend resolves the code
// itself from the id.
export const syncBudgetFromSapApi = async (
  budgetMasterId: string,
): Promise<{ message: string }> => {
  const { data } = await ServerAxios.post<{ message: string }>(
    `/master-data/budget/${budgetMasterId}/sap-sync`,
  );
  return data;
};
