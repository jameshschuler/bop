import { describe, expect, it } from "vitest";
import { tidyName } from "./players";

describe("tidyName", () => {
	it.each([
		["Sam", "Sam"],
		["  Sam   Rivera ", "Sam Rivera"],
		["Sam\tRivera", "Sam Rivera"],
		["   ", ""],
		["", ""],
	])("tidies %j to %j", (input, want) => {
		expect(tidyName(input)).toBe(want);
	});
});
