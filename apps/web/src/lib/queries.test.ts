import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: { auth: {} } }));

const { meQuery, showNewAvatar, statsQuery } = await import("./queries");

describe("showNewAvatar", () => {
	function seeded() {
		const queryClient = new QueryClient();
		queryClient.setQueryData(meQuery.queryKey, {
			id: "u1",
			displayName: "Sam",
			avatarUrl: null,
		});
		for (const key of [
			["clubs"],
			["clubs", "c1"],
			["mixes", "m1"],
			statsQuery.queryKey,
		]) {
			queryClient.setQueryData(key, {});
		}
		return queryClient;
	}

	it("sets the new avatar on your profile", async () => {
		const queryClient = seeded();

		await showNewAvatar(queryClient, "/api/v1/avatars/u1?v=2");

		expect(queryClient.getQueryData(meQuery.queryKey)?.avatarUrl).toBe(
			"/api/v1/avatars/u1?v=2",
		);
	});

	it("refreshes clubs and mixes, which show avatars, but not stats", async () => {
		const queryClient = seeded();

		await showNewAvatar(queryClient, null);

		const stale = (key: readonly unknown[]) =>
			queryClient.getQueryState(key)?.isInvalidated;
		expect(stale(["clubs"])).toBe(true);
		expect(stale(["clubs", "c1"])).toBe(true);
		expect(stale(["mixes", "m1"])).toBe(true);
		expect(stale(statsQuery.queryKey)).toBe(false);
		expect(queryClient.getQueryData(meQuery.queryKey)?.avatarUrl).toBeNull();
	});

	it("leaves the profile alone before it has loaded", async () => {
		const queryClient = new QueryClient();

		await showNewAvatar(queryClient, "/api/v1/avatars/u1?v=2");

		expect(queryClient.getQueryData(meQuery.queryKey)).toBeUndefined();
	});
});
