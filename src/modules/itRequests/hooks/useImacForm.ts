// Asset IMAC form (IMS-F-001): POST /access-request with category "IMAC".
import { imacDefaultValues, imacSchema } from "../utils/imac.schema";
import { imacToPayload } from "../utils/itRequest.payload";
import { useItRequestForm } from "./useItRequestForm";

export const useImacForm = () =>
	useItRequestForm({
		schema: imacSchema,
		defaultValues: imacDefaultValues,
		toPayload: imacToPayload,
		successTitle: "IMAC request submitted",
	});
