import { describe, expect, it } from "vitest";
import { confirmsName, tidyName } from "./players";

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

describe("confirmsName", () => {
	it.each([
		["Friday Bangers", "Friday Bangers", true],
		["  friday   Bangers ", "Friday Bangers", false],
		[" Friday  Bangers ", "Friday Bangers", true],
		["Friday", "Friday Bangers", false],
		["", "Friday Bangers", false],
	])("%j confirms %j: %s", (typed, name, want) => {
		expect(confirmsName(typed, name)).toBe(want);
	});
});
