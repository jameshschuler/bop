import { describe, expect, it } from "vitest";
import type { MixStatus } from "#/types/api";
import {
	clubFormFrom,
	clubRules,
	clubStanding,
	defaultClubForm,
	formatClubCounts,
	formatPlayerCount,
	formatStandingDetail,
	hasResults,
	inviteUrl,
	parseClubForm,
	podiumInOrder,
} from "./clubs";

describe("parseClubForm", () => {
	it("tidies the name and keeps the settings", () => {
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
		["a podium that goes up", { ...roadTrip, podiumPoints: [1, 2, 3] }],
	])("rejects %s", (_name, form) => {
		expect(parseClubForm(form)).toBeNull();
	});
});

describe("podiumInOrder", () => {
	it.each([
		[[3, 2, 1], true],
		[[2, 2, 0], true],
		[[0, 0, 0], true],
		[[5], true],
		[[1, 2, 1], false],
		[[3, 1, 2], false],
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

describe("clubRules", () => {
	const club = {
		picksPerPlayer: 1,
		votesPerPlayer: 3,
		pointsPerVote: 1,
		podiumPoints: [3, 2, 1],
		allowGuests: false,
	};

	it("lists each setting", () => {
		expect(clubRules(club)).toEqual([
			{ label: "Songs per player", value: "1" },
			{ label: "Votes per player", value: "3" },
			{ label: "Points per vote", value: "1" },
			{ label: "Podium points", value: "3 · 2 · 1" },
			{ label: "Guests", value: "Need an email" },
		]);
	});

	it("says when guests can join", () => {
		expect(clubRules({ ...club, allowGuests: true }).at(-1)).toEqual({
			label: "Guests",
			value: "Can join",
		});
	});
});

describe("formatStandingDetail", () => {
	it.each([
		[
			{ wins: 2, votes: 12, mixesPlayed: 5 },
			"2 wins · 12 votes · 5 mixes played",
		],
		[{ wins: 1, votes: 1, mixesPlayed: 1 }, "1 win · 1 vote · 1 mix played"],
		[
			{ wins: 0, votes: 0, mixesPlayed: 0 },
			"0 wins · 0 votes · 0 mixes played",
		],
	])("%o", (player, want) => {
		expect(formatStandingDetail(player)).toBe(want);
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

describe("formatClubCounts", () => {
	it.each([
		[4, 3, "4 players · 3 mixes"],
		[1, 1, "1 player · 1 mix"],
		[2, 0, "2 players"],
	])("%i players and %i mixes", (playerCount, mixCount, want) => {
		expect(formatClubCounts({ playerCount, mixCount })).toBe(want);
	});
});

describe("clubStanding", () => {
	it("shows your rank and points once a mix is scored", () => {
		expect(clubStanding({ scoredMixCount: 2, myRank: 2, myPoints: 9 })).toEqual(
			{ rank: "#2", points: "9 pts" },
		);
	});

	it("has nothing to show before any results", () => {
		expect(
			clubStanding({ scoredMixCount: 0, myRank: 1, myPoints: 0 }),
		).toBeNull();
	});
});

describe("clubFormFrom", () => {
	it("fills the form with the club's settings", () => {
		expect(
			clubFormFrom({
				id: "c",
				name: "Friday Bangers",
				ownerId: "o",
				inviteCode: "K3J7",
				picksPerPlayer: 2,
				votesPerPlayer: 5,
				pointsPerVote: 1,
				podiumPoints: [5, 3, 1],
				allowGuests: true,
				players: [],
				mixes: [],
			}),
		).toEqual({
			name: "Friday Bangers",
			picksPerPlayer: 2,
			votesPerPlayer: 5,
			pointsPerVote: 1,
			podiumPoints: [5, 3, 1],
			allowGuests: true,
		});
	});
});
