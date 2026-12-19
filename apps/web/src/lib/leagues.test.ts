import { describe, expect, it } from "vitest";
import type { MixtapeStatus } from "#/types/api";
import {
	defaultLeagueForm,
	formatPlayerCount,
	formatRules,
	hasResults,
	inviteUrl,
	parseCount,
	parseLeagueForm,
	podiumInOrder,
} from "./leagues";

describe("parseCount", () => {
	it.each([
		["0", 0, 100, 0],
		["3", 0, 100, 3],
		[" 12 ", 0, 100, 12],
		["100", 0, 100, 100],
		["101", 0, 100, null],
		["0", 1, 10, null],
		["-1", 0, 100, null],
		["1.5", 0, 100, null],
		["1e2", 0, 100, null],
		["", 0, 100, null],
		["three", 0, 100, null],
	])("parses %j between %d and %d as %j", (text, min, max, want) => {
		expect(parseCount(text, min, max)).toBe(want);
	});
});

describe("parseLeagueForm", () => {
	it("tidies the name and parses the numbers", () => {
		expect(
			parseLeagueForm({ ...defaultLeagueForm, name: "  Friday   Bangers " }),
		).toEqual({
			name: "Friday Bangers",
			picksPerPlayer: 1,
			votesPerPlayer: 3,
			pointsPerVote: 1,
			podiumPoints: [3, 2, 1],
			allowGuests: false,
		});
	});

	it("keeps the guests setting", () => {
		expect(
			parseLeagueForm({
				...defaultLeagueForm,
				name: "Road Trip",
				allowGuests: true,
			})?.allowGuests,
		).toBe(true);
	});

	const roadTrip = { ...defaultLeagueForm, name: "Road Trip" };

	it.each([
		["a blank name", { ...defaultLeagueForm, name: "   " }],
		["no songs per player", { ...roadTrip, picksPerPlayer: "0" }],
		["too many songs per player", { ...roadTrip, picksPerPlayer: "6" }],
		["no votes per player", { ...roadTrip, votesPerPlayer: "0" }],
		["too many votes per player", { ...roadTrip, votesPerPlayer: "11" }],
		["empty points per vote", { ...roadTrip, pointsPerVote: "" }],
		["a bad podium place", { ...roadTrip, podiumPoints: ["3", "", "1"] }],
		["a podium that goes up", { ...roadTrip, podiumPoints: ["1", "2", "3"] }],
	])("rejects %s", (_name, form) => {
		expect(parseLeagueForm(form)).toBeNull();
	});
});

describe("podiumInOrder", () => {
	it.each([
		[["3", "2", "1"], true],
		[["2", "2", "0"], true],
		[["0", "0", "0"], true],
		[["3", "", "1"], true],
		[["3", "", "5"], false],
		[["1", "2", "1"], false],
		[["", "", ""], true],
	])("%j is %s", (points, want) => {
		expect(podiumInOrder(points)).toBe(want);
	});
});

describe("inviteUrl", () => {
	it("links to the join page", () => {
		expect(inviteUrl("https://bop.onrender.com", "K3J7Q2M9")).toBe(
			"https://bop.onrender.com/join/K3J7Q2M9",
		);
	});
});

describe("formatPlayerCount", () => {
	it.each([
		[0, "0 players"],
		[1, "1 player"],
		[8, "8 players"],
	])("formats %d as %j", (count, want) => {
		expect(formatPlayerCount(count)).toBe(want);
	});
});

describe("formatRules", () => {
	it.each([
		[
			{
				picksPerPlayer: 1,
				votesPerPlayer: 3,
				pointsPerVote: 1,
				podiumPoints: [3, 2, 1],
			},
			"1 song and 3 votes each · 1 point per vote · podium 3, 2, 1",
		],
		[
			{
				picksPerPlayer: 2,
				votesPerPlayer: 1,
				pointsPerVote: 0,
				podiumPoints: [5],
			},
			"2 songs and 1 vote each · 0 points per vote · podium 5",
		],
	])("formats %o", (league, want) => {
		expect(formatRules(league)).toBe(want);
	});
});

describe("hasResults", () => {
	const mixtape = (status: MixtapeStatus) => ({
		id: status,
		theme: "Songs for a road trip",
		picksCloseAt: "2026-12-20T20:00:00Z",
		votesCloseAt: "2026-12-22T20:00:00Z",
		status,
	});

	it.each([
		["no mixtapes", [], false],
		["still picking", [mixtape("picking")], false],
		["counting votes", [mixtape("scoring")], false],
		["one scored", [mixtape("voting"), mixtape("done")], true],
	] as const)("%s", (_name, mixtapes, want) => {
		expect(hasResults({ mixtapes: [...mixtapes] })).toBe(want);
	});
});
