import { isAuthError } from "@supabase/supabase-js";
import { type ParsedLocation, redirect } from "@tanstack/react-router";
import { supabase } from "./supabase";

export const resendDelayMs = 60_000;

export type CodeKind = "login" | "add-email";

export const codeLength = 6;

export async function sendCode(kind: CodeKind, email: string): Promise<string> {
	const { error } =
		kind === "login"
			? await supabase.auth.signInWithOtp({
					email,
					options: { shouldCreateUser: true },
				})
			: await supabase.auth.updateUser({ email });
	if (error) {
		throw error;
	}
	return email;
}

export async function verifyCode(
	kind: CodeKind,
	email: string,
	code: string,
): Promise<void> {
	const { error } = await supabase.auth.verifyOtp({
		email,
		token: code,
		type: kind === "login" ? "email" : "email_change",
	});
	if (error) {
		throw error;
	}
}

export async function joinAsGuest(): Promise<void> {
	const { error } = await supabase.auth.signInAnonymously();
	if (error) {
		throw error;
	}
}

const fallbackMessages = {
	email: "Couldn't send the code. Try again.",
	code: "Couldn't log in. Try again.",
	guest: "Couldn't join as a guest. Try again.",
};

export function loginErrorMessage(
	error: unknown,
	step: keyof typeof fallbackMessages,
): string {
	switch (isAuthError(error) ? error.code : undefined) {
		case "otp_expired":
			return "That code is wrong or has expired.";
		case "over_email_send_rate_limit":
		case "over_request_rate_limit":
			return "Too many tries. Wait a few minutes and try again.";
		case "email_address_invalid":
		case "validation_failed":
			return "Check the email address.";
		case "email_address_not_authorized":
			return "Login emails aren't set up yet.";
		case "email_exists":
		case "user_already_exists":
			return "That email already has an account. Use another one, or log in with it and leave your guest leagues behind.";
		case "anonymous_provider_disabled":
			return "Guest joining is off. Log in with email instead.";
	}
	return fallbackMessages[step];
}

// Only paths on this site, so a crafted login link can't send someone elsewhere.
export function safeRedirect(value: unknown): string | undefined {
	if (
		typeof value !== "string" ||
		!value.startsWith("/") ||
		value.startsWith("//") ||
		value.startsWith("/\\") ||
		/\p{Cc}/u.test(value)
	) {
		return undefined;
	}
	return value;
}

export async function requireSession({
	location,
}: {
	location: ParsedLocation;
}): Promise<void> {
	const { data } = await supabase.auth.getSession();
	if (!data.session) {
		throw redirect({ to: "/login", search: { redirect: location.href } });
	}
}
