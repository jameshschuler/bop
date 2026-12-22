import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./http-errors";

const auth = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("./supabase", () => ({ supabase: { auth } }));

const { api, apiAssetUrl, publicApi } = await import("./api");

const fetchMock = vi.fn();

beforeEach(() => {
	vi.resetAllMocks();
	vi.stubGlobal("fetch", fetchMock);
	vi.stubEnv("VITE_API_URL", "http://api.test");
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});

describe("api", () => {
	it("sends the session token to the API", async () => {
		auth.getSession.mockResolvedValue({
			data: { session: { access_token: "token-123" } },
		});
		fetchMock.mockResolvedValue(Response.json({ id: "u1" }));

		await expect(api("/me")).resolves.toEqual({ id: "u1" });

		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe("http://api.test/api/v1/me");
		expect(init.headers.get("Authorization")).toBe("Bearer token-123");
		expect(init.headers.get("Content-Type")).toBe("application/json");
	});

	it("refuses to call the API when signed out", async () => {
		auth.getSession.mockResolvedValue({ data: { session: null } });

		await expect(api("/me")).rejects.toEqual(
			new ApiError(401, "Log in to continue."),
		);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

describe("publicApi", () => {
	it("calls the API without a session", async () => {
		fetchMock.mockResolvedValue(Response.json({ name: "Friday Bangers" }));

		await expect(publicApi("/invites/K3J7Q2M9")).resolves.toEqual({
			name: "Friday Bangers",
		});

		expect(fetchMock).toHaveBeenCalledWith(
			"http://api.test/api/v1/invites/K3J7Q2M9",
		);
		expect(auth.getSession).not.toHaveBeenCalled();
	});

	it("throws the API's error", async () => {
		fetchMock.mockResolvedValue(
			Response.json({ error: "invite not found" }, { status: 404 }),
		);

		await expect(publicApi("/invites/NOPE")).rejects.toEqual(
			new ApiError(404, "invite not found"),
		);
	});
});

describe("apiAssetUrl", () => {
	it("puts the API's origin in front of a path it returned", () => {
		expect(apiAssetUrl("/api/v1/avatars/u1?v=2")).toBe(
			"http://api.test/api/v1/avatars/u1?v=2",
		);
	});
});
