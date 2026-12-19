import { describe, expect, it } from "vitest";
import {
	closeTimes,
	defaultMixtapeForm,
	endStageCopy,
	formatDateTime,
	formatCountdown,
	formatDays,
	formatMixtapeStatus,
	formatPickProgress,
	formatPicksLeft,
	formatPlayerPicks,
	isOpen,
	type MixtapeForm,
	parseMixtapeForm,
	refetchDelay,
	tickInterval,
} from "./mixtapes";
import type { MixtapeStatus } from "#/types/api";

const now = new Date(2026, 11, 17, 18, 30);

const roadTrip: MixtapeForm = {
	theme: "  Songs for a   road trip ",
	pickingDays: 3,
	votingDays: 2,
};

describe("closeTimes", () => {
	it.each([
		["the default", defaultMixtapeForm, 20, 22],
		["one day each", { ...roadTrip, pickingDays: 1, votingDays: 1 }, 18, 19],
		[
			"two weeks each",
			{ ...roadTrip, pickingDays: 14, votingDays: 14 },
			31,
			45,
		],
	])("closes %s at 8pm", (_name, form, picksDay, votesDay) => {
		expect(closeTimes(form, now)).toEqual({
			picksCloseAt: new Date(2026, 11, picksDay, 20),
			votesCloseAt: new Date(2026, 11, votesDay, 20),
		});
	});

	it("closes picking the next evening even when started late at night", () => {
		const late = new Date(2026, 11, 17, 23, 45);
		expect(
			closeTimes({ ...roadTrip, pickingDays: 1 }, late).picksCloseAt,
		).toEqual(new Date(2026, 11, 18, 20));
	});
});

describe("parseMixtapeForm", () => {
	it("tidies the theme and sends UTC times", () => {
		expect(parseMixtapeForm(roadTrip, now)).toEqual({
			theme: "Songs for a road trip",
			picksCloseAt: new Date(2026, 11, 20, 20).toISOString(),
			votesCloseAt: new Date(2026, 11, 22, 20).toISOString(),
		});
	});

	it("rejects a blank theme", () => {
		expect(parseMixtapeForm({ ...roadTrip, theme: "   " }, now)).toBeNull();
	});
});

describe("formatDays", () => {
	it.each([
		[1, "1 day"],
		[3, "3 days"],
	])("%i is %s", (days, want) => {
		expect(formatDays(days)).toBe(want);
	});
});

describe("formatDateTime", () => {
	it("shows the day and time", () => {
		expect(formatDateTime("2026-12-20T20:00:00Z", "UTC")).toBe(
			"Sun, Dec 20, 8:00 PM",
		);
	});
});

describe("formatMixtapeStatus", () => {
	const times = {
		picksCloseAt: "2026-12-20T20:00:00Z",
		votesCloseAt: "2026-12-22T20:00:00+00:00",
	};
	const farAway = new Date("2026-12-17T12:00:00Z");

	it.each([
		["picking", "Picking until Sun, Dec 20, 8:00 PM"],
		["voting", "Voting until Tue, Dec 22, 8:00 PM"],
		["scoring", "Counting votes"],
		["done", "Results are in"],
	] as const)("describes %s", (status, want) => {
		expect(formatMixtapeStatus({ ...times, status }, farAway, "UTC")).toBe(
			want,
		);
	});

	it.each([
		["picking", "2026-12-19T20:00:00Z", "Picking until Sun, Dec 20, 8:00 PM"],
		["picking", "2026-12-19T20:00:01Z", "Picking ends in 23h 59m 59s"],
		["picking", "2026-12-20T19:15:30Z", "Picking ends in 44m 30s"],
		["picking", "2026-12-20T19:59:51Z", "Picking ends in 9s"],
		["picking", "2026-12-20T20:00:00Z", "Picking ended"],
		["voting", "2026-12-22T17:00:00Z", "Voting ends in 3h 00m 00s"],
		["voting", "2026-12-23T09:00:00Z", "Voting ended"],
	] as const)("counts down %s at %s", (status, now, want) => {
		expect(
			formatMixtapeStatus({ ...times, status }, new Date(now), "UTC"),
		).toBe(want);
	});
});

describe("formatCountdown", () => {
	it.each([
		[0, "0s"],
		[-5000, "0s"],
		[59_000, "59s"],
		[59_001, "1m 00s"],
		[400, "1s"],
		[60_000, "1m 00s"],
		[3_605_000, "1h 00m 05s"],
		[86_399_000, "23h 59m 59s"],
	])("%i ms is %s", (ms, want) => {
		expect(formatCountdown(ms)).toBe(want);
	});
});

describe("tickInterval", () => {
	const picking = (picksCloseAt: string) => ({
		status: "picking" as const,
		picksCloseAt,
		votesCloseAt: "2026-12-30T20:00:00Z",
	});
	const now = new Date("2026-12-17T12:00:00Z");

	it.each([
		["nothing open", [], 60_000],
		["closes in days", [picking("2026-12-20T20:00:00Z")], 60_000],
		["closes within a day", [picking("2026-12-18T08:00:00Z")], 1000],
		[
			"one of several closing soon",
			[picking("2026-12-25T20:00:00Z"), picking("2026-12-17T13:00:00Z")],
			1000,
		],
		[
			"done",
			[{ ...picking("2026-12-17T13:00:00Z"), status: "done" as const }],
			60_000,
		],
	])("%s", (_name, mixtapes, want) => {
		expect(tickInterval(mixtapes, now)).toBe(want);
	});
});

describe("refetchDelay", () => {
	const now = new Date("2026-12-17T12:00:00Z");
	const mixtape = (status: MixtapeStatus, picksCloseAt: string) => ({
		status,
		picksCloseAt,
		votesCloseAt: "2026-12-30T20:00:00Z",
	});

	it.each([
		["nothing to wait for", [], false],
		[
			"only finished mixtapes",
			[mixtape("done", "2026-12-17T12:10:00Z")],
			false,
		],
		[
			"picking closes in 30 seconds",
			[mixtape("picking", "2026-12-17T12:00:30Z")],
			31_000,
		],
		[
			"closing in days checks every minute",
			[mixtape("picking", "2026-12-20T12:00:00Z")],
			60_000,
		],
		[
			"already past retries soon",
			[mixtape("picking", "2026-12-17T11:00:00Z")],
			5000,
		],
	] as const)("%s", (_name, mixtapes, want) => {
		expect(refetchDelay([...mixtapes], now)).toBe(want);
	});
});

describe("isOpen", () => {
	it.each([
		["picking", true],
		["voting", true],
		["scoring", false],
		["done", false],
	] as const)("%s is open: %s", (status, want) => {
		expect(isOpen({ status })).toBe(want);
	});
});

describe("formatPickProgress", () => {
	const player = (picks: number) => ({
		userId: "u",
		displayName: "Sam",
		picks,
	});

	it.each([
		["nobody picked", [player(0), player(0)], 1, "0 of 2 done"],
		["one done", [player(1), player(0), player(0)], 1, "1 of 3 done"],
		["half done doesn't count", [player(1), player(2)], 2, "1 of 2 done"],
		["no players", [], 1, "0 of 0 done"],
	])("%s", (_name, players, picksPerPlayer, want) => {
		expect(formatPickProgress(players, picksPerPlayer)).toBe(want);
	});
});

describe("formatPlayerPicks", () => {
	it.each([
		[0, 1, "Not yet"],
		[1, 1, "Picked"],
		[1, 3, "1 of 3"],
		[3, 3, "Picked"],
	])("%i picks of %i", (picks, picksPerPlayer, want) => {
		expect(formatPlayerPicks(picks, picksPerPlayer)).toBe(want);
	});
});

describe("formatPicksLeft", () => {
	it.each([
		[0, 1, "Pick 1 more song."],
		[1, 3, "Pick 2 more songs."],
		[2, 2, "You've picked all your songs. Remove one to swap it."],
	])("%i picked of %i", (picked, allowed, want) => {
		expect(formatPicksLeft(picked, allowed)).toBe(want);
	});
});

describe("endStageCopy", () => {
	const player = (picks: number) => ({
		userId: "u",
		displayName: "Sam",
		picks,
	});

	it.each([
		[
			"everyone picked",
			[player(2), player(2)],
			"Everyone has picked. Voting opens right away.",
		],
		[
			"one waiting",
			[player(2), player(1)],
			"1 player hasn't finished picking. They can't pick once it ends, and voting opens right away.",
		],
		[
			"two waiting",
			[player(0), player(1), player(2)],
			"2 players haven't finished picking. They can't pick once it ends, and voting opens right away.",
		],
	])("ends picking when %s", (_name, players, description) => {
		expect(
			endStageCopy({ status: "picking", players, picksPerPlayer: 2 }),
		).toEqual({
			button: "End picking now",
			title: "End picking now?",
			description,
			action: "End picking",
		});
	});

	it("ends voting", () => {
		expect(
			endStageCopy({ status: "voting", players: [], picksPerPlayer: 1 })
				?.button,
		).toBe("End voting now");
	});

	it.each([
		"scoring",
		"done",
	] as const)("has nothing to end when %s", (status) => {
		expect(endStageCopy({ status, players: [], picksPerPlayer: 1 })).toBeNull();
	});
});
