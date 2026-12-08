// ERP User form (EBA-F-001): POST /access-request with category "ERP".
import { erpToPayload } from "../utils/erp.payload";
import { erpDefaultValues, erpSchema } from "../utils/erp.schema";
import { useItRequestForm } from "./useItRequestForm";

export const useErpForm = () =>
	useItRequestForm({
		schema: erpSchema,
		defaultValues: erpDefaultValues,
		toPayload: erpToPayload,
		successTitle: "ERP user request submitted",
	});
