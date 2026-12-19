import { describe, expect, it } from "vitest";
import type { MixStatus } from "#/types/api";
import {
	defaultClubForm,
	formatPlayerCount,
	formatRules,
	hasResults,
	inviteUrl,
	parseClubForm,
	parseCount,
	podiumInOrder,
} from "./clubs";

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

describe("parseClubForm", () => {
	it("tidies the name and parses the numbers", () => {
		expect(
			parseClubForm({ ...defaultClubForm, name: "  Friday   Bangers " }),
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
			parseClubForm({
				...defaultClubForm,
				name: "Road Trip",
				allowGuests: true,
			})?.allowGuests,
		).toBe(true);
	});

	const roadTrip = { ...defaultClubForm, name: "Road Trip" };

	it.each([
		["a blank name", { ...defaultClubForm, name: "   " }],
		["no songs per player", { ...roadTrip, picksPerPlayer: "0" }],
		["too many songs per player", { ...roadTrip, picksPerPlayer: "6" }],
		["no votes per player", { ...roadTrip, votesPerPlayer: "0" }],
		["too many votes per player", { ...roadTrip, votesPerPlayer: "11" }],
		["empty points per vote", { ...roadTrip, pointsPerVote: "" }],
		["a bad podium place", { ...roadTrip, podiumPoints: ["3", "", "1"] }],
		["a podium that goes up", { ...roadTrip, podiumPoints: ["1", "2", "3"] }],
	])("rejects %s", (_name, form) => {
		expect(parseClubForm(form)).toBeNull();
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
	])("formats %o", (club, want) => {
		expect(formatRules(club)).toBe(want);
	});
});

describe("hasResults", () => {
	const mix = (status: MixStatus) => ({
		id: status,
		theme: "Songs for a road trip",
		picksCloseAt: "2026-12-20T20:00:00Z",
		votesCloseAt: "2026-12-22T20:00:00Z",
		status,
	});

	it.each([
		["no mixes", [], false],
		["still picking", [mix("picking")], false],
		["counting votes", [mix("scoring")], false],
		["one scored", [mix("voting"), mix("done")], true],
	] as const)("%s", (_name, mixes, want) => {
		expect(hasResults({ mixes: [...mixes] })).toBe(want);
	});
});
