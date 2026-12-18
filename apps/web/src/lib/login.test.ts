import { AuthApiError } from "@supabase/supabase-js";
import { isRedirect, type ParsedLocation } from "@tanstack/react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
	getSession: vi.fn(),
	signInAnonymously: vi.fn(),
	signInWithOtp: vi.fn(),
	updateUser: vi.fn(),
	verifyOtp: vi.fn(),
}));

vi.mock("./supabase", () => ({ supabase: { auth } }));

const {
	joinAsGuest,
	loginErrorMessage,
	requireSession,
	safeRedirect,
	sendCode,
	verifyCode,
} = await import("./login");

beforeEach(() => {
	vi.resetAllMocks();
});

function authError(code: string): AuthApiError {
	return new AuthApiError("from supabase", 422, code);
}

describe("sendCode", () => {
	it("emails a login code and creates the account if it's new", async () => {
		auth.signInWithOtp.mockResolvedValue({ error: null });

		await expect(sendCode("login", "sam@example.com")).resolves.toBe(
			"sam@example.com",
		);
		expect(auth.signInWithOtp).toHaveBeenCalledWith({
			email: "sam@example.com",
			options: { shouldCreateUser: true },
		});
	});

	it("adds an email to a guest account", async () => {
		auth.updateUser.mockResolvedValue({ error: null });

		await expect(sendCode("add-email", "sam@example.com")).resolves.toBe(
			"sam@example.com",
		);
		expect(auth.updateUser).toHaveBeenCalledWith({ email: "sam@example.com" });
		expect(auth.signInWithOtp).not.toHaveBeenCalled();
	});

	it.each([
		["login", "signInWithOtp"],
		["add-email", "updateUser"],
	] as const)("throws when the %s code can't be sent", async (kind, method) => {
		const error = authError("over_email_send_rate_limit");
		auth[method].mockResolvedValue({ error });

		await expect(sendCode(kind, "sam@example.com")).rejects.toBe(error);
	});
});

describe("verifyCode", () => {
	it.each([
		["login", "email"],
		["add-email", "email_change"],
	] as const)("checks a %s code as %s", async (kind, type) => {
		auth.verifyOtp.mockResolvedValue({ error: null });

		await verifyCode(kind, "sam@example.com", "123456");

		expect(auth.verifyOtp).toHaveBeenCalledWith({
			email: "sam@example.com",
			token: "123456",
			type,
		});
	});

	it("throws a wrong code", async () => {
		const error = authError("otp_expired");
		auth.verifyOtp.mockResolvedValue({ error });

		await expect(verifyCode("login", "sam@example.com", "000000")).rejects.toBe(
			error,
		);
	});
});

describe("joinAsGuest", () => {
	it("starts an anonymous session", async () => {
		auth.signInAnonymously.mockResolvedValue({ error: null });

		await joinAsGuest();

		expect(auth.signInAnonymously).toHaveBeenCalled();
	});

	it("throws when guests can't sign in", async () => {
		const error = authError("anonymous_provider_disabled");
		auth.signInAnonymously.mockResolvedValue({ error });

		await expect(joinAsGuest()).rejects.toBe(error);
	});
});

describe("loginErrorMessage", () => {
	it.each([
		[authError("otp_expired"), "code", "That code is wrong or has expired."],
		[
			authError("over_email_send_rate_limit"),
			"email",
			"Too many tries. Wait a few minutes and try again.",
		],
		[
			authError("over_request_rate_limit"),
			"code",
			"Too many tries. Wait a few minutes and try again.",
		],
		[authError("email_address_invalid"), "email", "Check the email address."],
		[authError("validation_failed"), "email", "Check the email address."],
		[
			authError("email_address_not_authorized"),
			"email",
			"Login emails aren't set up yet.",
		],
		[
			authError("email_exists"),
			"email",
			"That email already has an account. Use another one, or log in with it and leave your guest leagues behind.",
		],
		[
			authError("user_already_exists"),
			"email",
			"That email already has an account. Use another one, or log in with it and leave your guest leagues behind.",
		],
		[
			authError("unexpected_failure"),
			"email",
			"Couldn't send the code. Try again.",
		],
		[new TypeError("Failed to fetch"), "code", "Couldn't log in. Try again."],
		[
			authError("anonymous_provider_disabled"),
			"guest",
			"Guest joining is off. Log in with email instead.",
		],
		[
			new TypeError("Failed to fetch"),
			"guest",
			"Couldn't join as a guest. Try again.",
		],
	] as const)("explains %o on the %s step", (error, step, message) => {
		expect(loginErrorMessage(error, step)).toBe(message);
	});
});

describe("safeRedirect", () => {
	it.each([
		["/join/K3J7Q2M9", "/join/K3J7Q2M9"],
		["/leagues/new?from=home", "/leagues/new?from=home"],
		["//evil.example", undefined],
		["/\\evil.example", undefined],
		["https://evil.example", undefined],
		["/\t/evil.example", undefined],
		["/\n/evil.example", undefined],
		["", undefined],
		[undefined, undefined],
		[42, undefined],
	])("keeps %j as %j", (value, want) => {
		expect(safeRedirect(value)).toBe(want);
	});
});

describe("requireSession", () => {
	const location = { href: "/join/K3J7Q2M9?from=chat" } as ParsedLocation;

	it("lets a logged-in player through", async () => {
		auth.getSession.mockResolvedValue({
			data: { session: { access_token: "token-123" } },
		});

		await expect(requireSession({ location })).resolves.toBeUndefined();
	});

	it("sends a logged-out visitor to login and back", async () => {
		auth.getSession.mockResolvedValue({ data: { session: null } });

		const thrown = await requireSession({ location }).catch((error) => error);

		expect(isRedirect(thrown)).toBe(true);
		expect(thrown.options).toMatchObject({
			to: "/login",
			search: { redirect: "/join/K3J7Q2M9?from=chat" },
		});
	});
});
