import { ServerAxios } from "../../../services/ServerAxios";
import type { AccessRequestPayload } from "../utils/itRequest.payload";

export const IT_REQUEST_API_ROUTES = {
	create: "/access-request",
} as const;

export type CreatedAccessRequest = {
	id: string;
	referenceNumber: string;
	status: string;
};

type CreateResponse = {
	success: boolean;
	message?: string;
	data: CreatedAccessRequest;
};

export const itRequestApi = {
	create: async (
		payload: AccessRequestPayload,
	): Promise<CreatedAccessRequest> => {
		const { data } = await ServerAxios.post<CreateResponse>(
			IT_REQUEST_API_ROUTES.create,
			payload,
		);
		return data.data;
	},
};
