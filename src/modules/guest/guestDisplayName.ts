import type { Guest } from "../../context/Auth/GuestAuthContext";

/** The guest's own name for greetings and the avatar menu ("" if unknown). */
export const guestDisplayName = (guest?: Guest | null): string => {
	if (!guest) return "";
	const fromParts = [guest.first_name ?? guest.firstName, guest.last_name ?? guest.lastName]
		.map((part) => part?.trim())
		.filter(Boolean)
		.join(" ");
	return guest.name?.trim() || fromParts;
};
