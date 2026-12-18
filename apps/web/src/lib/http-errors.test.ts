import { describe, expect, it } from "vitest";
import { ApiError, shouldRetry } from "./http-errors";

describe("shouldRetry", () => {
	it.each([
		["a client error", new ApiError(401, "unauthorized"), 0, false],
		["a server error", new ApiError(502, "could not verify session"), 0, true],
		["a network error", new TypeError("Failed to fetch"), 2, true],
		["the last allowed attempt", new TypeError("Failed to fetch"), 3, false],
	])("on %s returns %s", (_name, error, failureCount, want) => {
		expect(shouldRetry(failureCount, error)).toBe(want);
	});
});
