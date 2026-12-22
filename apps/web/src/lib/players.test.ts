import { describe, expect, it } from "vitest";
import { confirmsName, statTiles, tidyName } from "./players";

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

describe("statTiles", () => {
	const stats = {
		clubs: 2,
		mixesPlayed: 5,
		wins: 2,
		podiums: 4,
		points: 31,
		votes: 12,
		bestPick: null,
	};

	it("lists every stat with the win rate under wins", () => {
		expect(statTiles(stats)).toEqual([
			{ label: "Points", value: "31" },
			{ label: "Wins", value: "2", detail: "40% of mixes" },
			{ label: "Podiums", value: "4", detail: "Top 3 finishes" },
			{ label: "Votes received", value: "12" },
			{ label: "Mixes played", value: "5" },
			{ label: "Clubs", value: "2" },
		]);
	});

	it("rounds the win rate", () => {
		expect(statTiles({ ...stats, wins: 1, mixesPlayed: 3 })[1].detail).toBe(
			"33% of mixes",
		);
	});

	it("has no win rate before the first mix", () => {
		expect(
			statTiles({ ...stats, wins: 0, mixesPlayed: 0 })[1].detail,
		).toBeUndefined();
	});
});
