import { z } from "zod";

import type { RetireeProfileInput } from "../types/medicalClaimListing.types";
import { EMAIL_REGEX, MOBILE_REGEX, toIndianNationalMobile } from "./reimbursementClaim.schemas";

/* -------------------------------------------------------------------------- */
/* Retiree profile — same rules as backend mediclaim.profile.ts               */
/*   alternate mobile  required, valid, different from the mobile            */
/*   address           required, 10–300 characters                           */
/*   alternate email   required, valid, different from the email              */
/*   spouse mobile / email  required when the spouse is covered               */
/* -------------------------------------------------------------------------- */

const MIN_ADDRESS = 10;
const MAX_ADDRESS = 300;

export const retireeProfileSchema = (holder: {
	mobile?: string | null;
	email?: string | null;
	spouseCovered: boolean;
}) =>
	z
		.object({
			alternateMobile: z
				.string()
				.trim()
				.min(1, "Alternate mobile number is required.")
				.transform(toIndianNationalMobile)
				.pipe(
					z
						.string()
						.regex(MOBILE_REGEX, "Enter a valid 10-digit mobile number starting with 6-9."),
				),
			residentialAddress: z
				.string()
				.trim()
				.min(1, "Residential address is required.")
				.min(MIN_ADDRESS, `Enter the full address (at least ${MIN_ADDRESS} characters).`)
				.max(MAX_ADDRESS, `Address must be at most ${MAX_ADDRESS} characters.`),
			alternateEmail: z
				.string()
				.trim()
				.min(1, "Alternate email address is required.")
				.max(254, "Email is too long.")
				.regex(EMAIL_REGEX, "Enter a valid email address.")
				.transform((value) => value.toLowerCase()),
			spouseMobile: z.string().trim(),
			spouseEmail: z.string().trim(),
		})
		.superRefine((value, ctx) => {
			if (holder.mobile && value.alternateMobile === toIndianNationalMobile(holder.mobile)) {
				ctx.addIssue({
					code: "custom",
					path: ["alternateMobile"],
					message: "The alternate mobile must be different from your mobile.",
				});
			}
			if (holder.email && value.alternateEmail === holder.email.trim().toLowerCase()) {
				ctx.addIssue({
					code: "custom",
					path: ["alternateEmail"],
					message: "The alternate email must be different from your email.",
				});
			}
			const spouseMobile = toIndianNationalMobile(value.spouseMobile);
			if (holder.spouseCovered || value.spouseMobile) {
				if (!value.spouseMobile) {
					ctx.addIssue({
						code: "custom",
						path: ["spouseMobile"],
						message: "Spouse mobile number is required (your spouse is covered).",
					});
				} else if (!MOBILE_REGEX.test(spouseMobile)) {
					ctx.addIssue({
						code: "custom",
						path: ["spouseMobile"],
						message: "Enter a valid 10-digit mobile number starting with 6-9.",
					});
				}
			}
			if (holder.spouseCovered || value.spouseEmail) {
				if (!value.spouseEmail) {
					ctx.addIssue({
						code: "custom",
						path: ["spouseEmail"],
						message: "Spouse email address is required (your spouse is covered).",
					});
				} else if (!EMAIL_REGEX.test(value.spouseEmail)) {
					ctx.addIssue({
						code: "custom",
						path: ["spouseEmail"],
						message: "Enter a valid email address.",
					});
				}
			}
		})
		.transform(
			(value): RetireeProfileInput => ({
				...value,
				spouseMobile: value.spouseMobile ? toIndianNationalMobile(value.spouseMobile) : "",
				spouseEmail: value.spouseEmail.toLowerCase(),
			}),
		);

export const toProfileErrors = (
	error: z.ZodError,
): Partial<Record<keyof RetireeProfileInput, string>> => {
	const out: Partial<Record<keyof RetireeProfileInput, string>> = {};
	for (const issue of error.issues) {
		const key = String(issue.path[0] ?? "") as keyof RetireeProfileInput;
		if (key && !out[key]) out[key] = issue.message;
	}
	return out;
};

/** Mobile change in the guest portal (OTP to the new number). */
export const newMobileSchema = z
	.string()
	.trim()
	.min(1, "Enter the new mobile number.")
	.transform(toIndianNationalMobile)
	.pipe(z.string().regex(MOBILE_REGEX, "Enter a valid 10-digit mobile number starting with 6-9."));
